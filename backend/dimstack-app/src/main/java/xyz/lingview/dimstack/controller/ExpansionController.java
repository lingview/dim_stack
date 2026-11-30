package xyz.lingview.dimstack.controller;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.node.ObjectNode;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.client.RestClient;
import xyz.lingview.dimstack.annotation.RequiresPermission;
import xyz.lingview.dimstack.common.ApiResponse;
import xyz.lingview.dimstack.config.ThemeProperties;
import xyz.lingview.dimstack.dto.request.ThemeSlugRequestDTO;
import xyz.lingview.dimstack.dto.response.ThemeDetailResponseDTO;
import xyz.lingview.dimstack.dto.response.ThemeListResponseDTO;
import xyz.lingview.dimstack.service.SiteConfigService;
import xyz.lingview.dimstack.service.UpdateService;

import java.io.*;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.file.DirectoryStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.time.Duration;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;
import java.util.zip.ZipInputStream;

/**
 * @Auther: lingview
 * @Date: 2025/09/22 18:57:54
 * @Description: 系统扩展控制器
 */
@RestController
@RequestMapping("/api")
public class ExpansionController {

    @Autowired
    private SiteConfigService siteConfigService;

    @Autowired
    private RestClient restClient;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private ThemeProperties themeProperties;

    @Autowired
    private UpdateService updateService;

    private static final String DEFAULT_THEME = "default";

    // 主题名字只允许字母、数字、连字符和下划线
    private static final Pattern THEME_SLUG_PATTERN = Pattern.compile("^[a-zA-Z0-9_-]+$");

    @PostMapping("/getthemeslist")
    @RequiresPermission("system:theme:management")
    public ApiResponse<ThemeListResponseDTO> getThemesList() {
        try {
            // 从数据库获取扩展服务器地址
            String expansionServer = siteConfigService.getExpansionServer();

            if (expansionServer == null || expansionServer.isEmpty()) {
                return ApiResponse.error(400, "扩展服务器地址未配置");
            }

            // 从扩展服务器获取主题列表
            String themesJson = restClient.get().uri(expansionServer).retrieve().body(String.class);

            if (themesJson != null) {
                ThemeListResponseDTO responseDTO = new ThemeListResponseDTO();
                JsonNode themes = objectMapper.readTree(themesJson);

                String currentVersion = updateService.getCurrentVersion();
                if (themes.isArray()) {
                    for (JsonNode theme : themes) {
                        if (theme instanceof ObjectNode obj) {
                            String min = optText(theme, "min_core_version");
                            String max = optText(theme, "max_core_version");
                            obj.put("compatible", updateService.isCoreVersionInRange(currentVersion, min, max));
                            obj.put("current_core_version", currentVersion);
                        }
                    }
                }

                responseDTO.setData(themes);
                return ApiResponse.success(responseDTO);
            } else {
                return ApiResponse.error(500, "无法从扩展服务器获取主题列表");
            }
        } catch (Exception e) {
            return ApiResponse.error(500, "获取主题列表失败: " + e.getMessage());
        }
    }

    @PostMapping("/gettheme")
    @RequiresPermission("system:theme:management")
    public ApiResponse<ThemeDetailResponseDTO> getTheme(@RequestBody ThemeSlugRequestDTO request) {
        ThemeDetailResponseDTO responseDTO = new ThemeDetailResponseDTO();
        try {
            String slug = request.getSlug();
            if (slug == null || slug.isEmpty()) {
                return ApiResponse.error(400, "主题标识(slug)不能为空");
            }

            // 验证主题标识的合法性
            if (!isValidThemeSlug(slug)) {
                return ApiResponse.error(400, "主题标识包含非法字符，只允许字母、数字、连字符和下划线");
            }

            // 从数据库获取扩展服务器地址
            String expansionServer = siteConfigService.getExpansionServer();
            if (expansionServer == null || expansionServer.isEmpty()) {
                return ApiResponse.error(400, "扩展服务器地址未配置");
            }

            // 从扩展服务器获取主题列表
            String themesJson = restClient.get().uri(expansionServer).retrieve().body(String.class);
            if (themesJson == null) {
                return ApiResponse.error(500, "无法从扩展服务器获取主题列表");
            }

            JsonNode themes = objectMapper.readTree(themesJson);
            JsonNode targetTheme = null;

            // 查找匹配的主题
            if (themes.isArray()) {
                for (JsonNode theme : themes) {
                    if (slug.equals(theme.get("slug").asString())) {
                        targetTheme = theme;
                        break;
                    }
                }
            }

            if (targetTheme == null) {
                return ApiResponse.error(404, "未找到标识为 '" + slug + "' 的主题");
            }

            // 校验主题与当前系统核心版本的兼容性
            String currentVersion = updateService.getCurrentVersion();
            String minCore = optText(targetTheme, "min_core_version");
            String maxCore = optText(targetTheme, "max_core_version");
            if (!updateService.isCoreVersionInRange(currentVersion, minCore, maxCore)) {
                return ApiResponse.error(400, String.format(
                        "主题 '%s' 与当前系统核心版本 %s 不兼容（要求核心版本 %s ~ %s）",
                        slug, currentVersion,
                        minCore == null ? "不限" : minCore,
                        maxCore == null ? "不限" : maxCore));
            }

            // 获取下载URL
            String downloadUrl = targetTheme.get("download_url").asString();
            if (downloadUrl == null || downloadUrl.isEmpty()) {
                return ApiResponse.error(400, "主题下载链接无效");
            }

            // 下载并解压主题
            boolean downloadSuccess = downloadAndExtractTheme(downloadUrl, slug);
            if (downloadSuccess) {
                responseDTO.setData(targetTheme);
                responseDTO.setMessage("主题 '" + slug + "' 下载并安装成功");
                return ApiResponse.success("主题 '" + slug + "' 下载并安装成功", responseDTO);
            } else {
                return ApiResponse.error(500, "主题 '" + slug + "' 下载或解压失败");
            }
        } catch (Exception e) {
            return ApiResponse.error(500, "获取主题失败: " + e.getMessage());
        }
    }

    @PostMapping("/deletetheme")
    @RequiresPermission("system:theme:management")
    public ApiResponse<Void> deleteTheme(@RequestBody ThemeSlugRequestDTO request) {
        try {
            String slug = request.getSlug();
            if (slug == null || slug.isEmpty()) {
                return ApiResponse.error(400, "主题标识(slug)不能为空");
            }

            // 验证主题标识的合法性
            if (!isValidThemeSlug(slug)) {
                return ApiResponse.error(400, "主题标识包含非法字符，只允许字母、数字、连字符和下划线");
            }

            // 是否删除的是当前激活的主题（允许删除，删除后回退到默认主题）
            String activeTheme = siteConfigService.getSiteTheme();
            boolean deletingActive = slug.equals(activeTheme);

            // 构建主题路径
            String themesPath = "themes";
            Path themeDir = Path.of(themesPath, slug).normalize();

            // 验证路径是否在themes目录内，防止路径遍历攻击
            Path themesBasePath = Path.of(themesPath).toAbsolutePath().normalize();
            if (!themeDir.toAbsolutePath().normalize().startsWith(themesBasePath)) {
                return ApiResponse.error(400, "非法的主题路径");
            }

            // 检查主题目录是否存在
            if (!Files.exists(themeDir)) {
                return ApiResponse.error(404, "主题目录 '" + slug + "' 不存在");
            }

            // 确保这是一个目录而不是文件
            if (!Files.isDirectory(themeDir)) {
                return ApiResponse.error(400, "'" + slug + "' 不是一个有效的主题目录");
            }

            // 删除主题目录
            deleteDirectory(themeDir);

            // 若删除的是当前激活主题，回退到默认主题，避免前台找不到主题资源
            if (deletingActive) {
                siteConfigService.updateSiteTheme(DEFAULT_THEME);
                themeProperties.setActiveTheme(DEFAULT_THEME);
                return ApiResponse.success("主题 '" + slug + "' 删除成功，已切换回默认主题");
            }

            return ApiResponse.success("主题 '" + slug + "' 删除成功");
        } catch (Exception e) {
            return ApiResponse.error(500, "删除主题失败: " + e.getMessage());
        }
    }


    private String optText(JsonNode node, String field) {
        JsonNode value = node.get(field);
        if (value == null || value.isNull()) {
            return null;
        }
        String text = value.asString();
        return (text == null || text.isBlank()) ? null : text;
    }

    /**
     * 验证主题标识是否合法
     * @param slug 主题标识
     * @return 是否合法
     */
    private boolean isValidThemeSlug(String slug) {
        if (slug == null || slug.isEmpty()) {
            return false;
        }

        if (slug.contains("..") || slug.contains("/") || slug.contains("\\") || slug.contains(":")) {
            return false;
        }

        return THEME_SLUG_PATTERN.matcher(slug).matches();
    }

    /**
     * 下载并解压主题
     * @param downloadUrl 下载链接
     * @param themeSlug 主题标识
     * @return 是否成功
     */
    private boolean downloadAndExtractTheme(String downloadUrl, String themeSlug) {
        try {
            String themesPath = "themes";
            Path themesDir = Path.of(themesPath);
            if (!Files.exists(themesDir)) {
                Files.createDirectories(themesDir);
            }

            Path themeDir = Path.of(themesPath, themeSlug).normalize();

            Path themesBasePath = Path.of(themesPath).toAbsolutePath().normalize();
            if (!themeDir.toAbsolutePath().normalize().startsWith(themesBasePath)) {
                throw new IOException("非法的主题路径");
            }

            if (Files.exists(themeDir)) {
                deleteDirectory(themeDir);
            }

            Path tempFile = Files.createTempFile("theme_", ".zip");
            try {
                HttpClient client = HttpClient.newBuilder()
                        .followRedirects(HttpClient.Redirect.NORMAL)
                        .connectTimeout(Duration.ofSeconds(30))
                        .build();
                HttpRequest httpRequest = HttpRequest.newBuilder(URI.create(downloadUrl))
                        .timeout(Duration.ofMinutes(5))
                        .GET()
                        .build();
                HttpResponse<Path> response = client.send(httpRequest,
                        HttpResponse.BodyHandlers.ofFile(tempFile));

                if (response.statusCode() != 200) {
                    throw new IOException("下载主题失败，HTTP 状态码: " + response.statusCode());
                }
                if (!isZipFile(tempFile)) {
                    throw new IOException("下载内容不是有效的 ZIP 文件，请检查主题下载地址");
                }

                unzipFile(tempFile, themeDir);

                flattenSingleRootDir(themeDir);

                try (DirectoryStream<Path> ds = Files.newDirectoryStream(themeDir)) {
                    if (!ds.iterator().hasNext()) {
                        throw new IOException("主题解压后内容为空");
                    }
                }
            } finally {
                Files.deleteIfExists(tempFile);
            }

            return true;
        } catch (Exception e) {
            e.printStackTrace();
            return false;
        }
    }

    private boolean isZipFile(Path file) {
        try (InputStream in = Files.newInputStream(file)) {
            byte[] header = new byte[4];
            int read = in.read(header);
            if (read < 4) {
                return false;
            }
            return header[0] == 0x50 && header[1] == 0x4B
                    && (header[2] == 0x03 || header[2] == 0x05 || header[2] == 0x07);
        } catch (IOException e) {
            return false;
        }
    }

    private void flattenSingleRootDir(Path themeDir) throws IOException {
        if (Files.exists(themeDir.resolve("index.html"))) {
            return;
        }

        List<Path> entries = new ArrayList<>();
        try (DirectoryStream<Path> ds = Files.newDirectoryStream(themeDir)) {
            for (Path p : ds) {
                entries.add(p);
            }
        }

        if (entries.size() != 1 || !Files.isDirectory(entries.get(0))) {
            return;
        }

        Path inner = entries.get(0);
        List<Path> children = new ArrayList<>();
        try (DirectoryStream<Path> ds = Files.newDirectoryStream(inner)) {
            for (Path child : ds) {
                children.add(child);
            }
        }

        for (Path child : children) {
            Files.move(child, themeDir.resolve(child.getFileName().toString()),
                    StandardCopyOption.REPLACE_EXISTING);
        }
        Files.delete(inner);
    }

    /**
     * 解压ZIP文件
     * @param zipFile ZIP文件路径
     * @param destDir 目标目录
     * @throws IOException IO异常
     */
    private void unzipFile(Path zipFile, Path destDir) throws IOException {
        try (InputStream in = Files.newInputStream(zipFile);
             ZipInputStream zipIn = new ZipInputStream(in)) {

            if (!Files.exists(destDir)) {
                Files.createDirectories(destDir);
            }

            java.util.zip.ZipEntry entry = zipIn.getNextEntry();
            while (entry != null) {
                String entryName = entry.getName();
                if (entryName.contains("..")) {
                    throw new IOException("ZIP条目包含非法路径: " + entryName);
                }

                Path entryPath = destDir.resolve(entryName).normalize();

                if (!entryPath.startsWith(destDir)) {
                    throw new IOException("非法路径: " + entry.getName());
                }

                if (entry.isDirectory()) {
                    if (!Files.exists(entryPath)) {
                        Files.createDirectories(entryPath);
                    }
                } else {
                    Path parent = entryPath.getParent();
                    if (!Files.exists(parent)) {
                        Files.createDirectories(parent);
                    }

                    try (OutputStream out = Files.newOutputStream(entryPath)) {
                        byte[] buffer = new byte[1024];
                        int len;
                        while ((len = zipIn.read(buffer)) > 0) {
                            out.write(buffer, 0, len);
                        }
                    }
                }

                zipIn.closeEntry();
                entry = zipIn.getNextEntry();
            }
        }
    }

    /**
     * 递归删除目录
     * @param dir 目录路径
     * @throws IOException IO异常
     */
    private void deleteDirectory(Path dir) throws IOException {
        if (Files.exists(dir)) {
            Path themesBasePath = Path.of("themes").toAbsolutePath().normalize();
            if (!dir.toAbsolutePath().normalize().startsWith(themesBasePath)) {
                throw new IOException("非法的删除路径: " + dir);
            }

            Files.walk(dir)
                .sorted(java.util.Comparator.reverseOrder())
                .map(Path::toFile)
                .forEach(File::delete);
        }
    }


}
