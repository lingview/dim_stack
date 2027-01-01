import os
import re
import subprocess
import yaml
from datetime import datetime

# 该脚本请复制至项目根目录执行
OUTPUT_FILE = 'update_log.yaml'


def run_git_command(cmd):
    result = subprocess.run(
        cmd,
        shell=True,
        capture_output=True,
        text=True,
        encoding='utf-8',
        errors='ignore'
    )
    return result.stdout.strip()


def get_version_commits():
    cmd = 'git log --all --reverse --format="%h|%ai|%s" -- backend/dimstack-app/src/main/resources/system_version.txt backend/src/main/resources/system_version.txt'
    output = run_git_command(cmd)

    commits = []
    for line in output.split('\n'):
        if line.strip():
            parts = line.split('|', 2)
            if len(parts) == 3:
                commits.append({
                    'hash': parts[0],
                    'date': parts[1].split(' ')[0],
                    'message': parts[2].strip()
                })
    commits.reverse()
    return commits


def get_version_number_at_commit(commit_hash):
    for path in ('backend/dimstack-app/src/main/resources/system_version.txt',
                 'backend/src/main/resources/system_version.txt'):
        version = run_git_command(f'git show {commit_hash}:{path}')
        if version:
            return version.strip()
    return ''


def get_commits_between(old_commit, new_commit):
    if old_commit:
        cmd = f'git log --format="%h|%ai|%s" {old_commit}..{new_commit}'
    else:
        cmd = f'git log --format="%h|%ai|%s" {new_commit}'

    output = run_git_command(cmd)
    commits = []

    for line in output.split('\n'):
        if line.strip():
            parts = line.split('|', 2)
            if len(parts) == 3:
                msg = parts[2].strip()
                if 'chore(version)' not in msg and 'chore(system)' not in msg:
                    commits.append({
                        'hash': parts[0],
                        'date': parts[1].split(' ')[0],
                        'message': msg
                    })

    return commits


def categorize_commit(message):
    msg_lower = message.lower()

    if any(kw in msg_lower for kw in ['cve', '漏洞', '越权', 'xss', 'csrf', 'security']):
        return '安全修复'
    elif any(kw in msg_lower for kw in ['feat', '添加', '新增', '实现', '支持', '加入']):
        return '新功能'
    elif any(kw in msg_lower for kw in ['fix', '修复', '解决']):
        return '问题修复'
    elif any(kw in msg_lower for kw in ['优化', '改进', '调整', '提升']):
        return '体验优化'
    elif any(kw in msg_lower for kw in ['style', '样式', 'ui']):
        return '样式调整'
    elif any(kw in msg_lower for kw in ['refactor', '重构']):
        return '代码重构'
    elif any(kw in msg_lower for kw in ['docs', '文档', 'readme']):
        return '文档更新'
    elif any(kw in msg_lower for kw in ['chore', '清理', '移除', '升级依赖']):
        return '日常维护'
    else:
        return '其他'


def extract_feature(message):
    message = re.sub(r'^(feat|fix|chore|docs|style|refactor|build|revert|perf)\s*[\(\[：:][^\)\]]*[\)\)]\s*[:：]?\s*', '', message)
    message = re.sub(r'^(feat|fix|chore|docs|style|refactor|build|revert|perf)[:：]\s*', '', message)
    return message.strip()


def load_existing_data(output_file):
    if not os.path.exists(output_file):
        return None
    try:
        with open(output_file, 'r', encoding='utf-8') as f:
            data = yaml.safe_load(f)
    except Exception as e:
        print(f"读取已有 {output_file} 失败，将全量重新生成: {e}")
        return None
    if not isinstance(data, dict) or not isinstance(data.get('versions'), list):
        print(f"已有 {output_file} 格式不符合预期，将全量重新生成")
        return None
    return data


def build_version_entry(commit, prev_commit):
    version_hash = commit['hash']
    system_version = get_version_number_at_commit(version_hash)
    commits = get_commits_between(prev_commit['hash'] if prev_commit else None, version_hash)
    if not commits:
        return None

    changes = {}
    for c in commits:
        category = categorize_commit(c['message'])
        feature = extract_feature(c['message'])
        if feature:
            changes.setdefault(category, []).append(feature)

    entry = {
        'version': system_version,
        'version_hash': version_hash,
        'date': commit['date'],
    }
    if changes:
        entry['changes'] = changes
    return entry


def merge_versions(entries):
    merged = {}
    for entry in entries:
        version = str(entry.get('version'))
        if version not in merged:
            merged[version] = entry
    versions = list(merged.values())
    versions.sort(key=lambda e: e.get('date') or '', reverse=True)
    return versions


def generate_yaml_changelog():
    existing = load_existing_data(OUTPUT_FILE)
    is_incremental = existing is not None

    print("检测到已有 update_log.yaml，执行增量更新..." if is_incremental else "未发现已有 update_log.yaml，执行首次全量生成...")

    version_commits = get_version_commits()
    if not version_commits:
        print("未找到版本提交记录")
        return

    print(f"共找到 {len(version_commits)} 个版本提交")

    existing_versions = existing.get('versions', []) if is_incremental else []
    existing_hashes = {
        str(e.get('version_hash')) for e in existing_versions if e.get('version_hash')
    }

    if is_incremental:
        new_version_commits = []
        for i, commit in enumerate(version_commits):
            if any(h.startswith(commit['hash']) or commit['hash'].startswith(h) for h in existing_hashes):
                break
            new_version_commits.append((i, commit))

        print(f"检测到 {len(new_version_commits)} 个新增版本提交")
        new_entries = []
        for i, commit in new_version_commits:
            print(f"正在处理新增版本 {commit['hash']} ({commit['date']})...")
            prev_commit = version_commits[i + 1] if i + 1 < len(version_commits) else None
            entry = build_version_entry(commit, prev_commit)
            if entry:
                new_entries.append(entry)

        versions_data = merge_versions(new_entries + existing_versions)
    else:
        versions_data = []
        for i, commit in enumerate(version_commits):
            print(f"正在处理版本 {commit['hash']} ({commit['date']})...")
            prev_commit = version_commits[i + 1] if i + 1 < len(version_commits) else None
            entry = build_version_entry(commit, prev_commit)
            if entry:
                versions_data.append(entry)

        versions_data = merge_versions(versions_data)

    metadata = existing.get('metadata', {}) if is_incremental else {}
    data = {
        'metadata': {
            'project_name': metadata.get('project_name', '次元栈 · Dim Stack'),
            'generated_at': datetime.now().strftime('%Y-%m-%d %H:%M:%S'),
            'total_versions': len(versions_data)
        },
        'versions': versions_data
    }

    with open(OUTPUT_FILE, 'w', encoding='utf-8') as f:
        yaml.dump(
            data,
            f,
            allow_unicode=True,
            default_flow_style=False,
            sort_keys=False,
            width=120
        )

    print(f"\nYAML 文件已{'增量更新' if is_incremental else '生成'}: {OUTPUT_FILE}")
    print(f"共 {len(versions_data)} 个版本")


if __name__ == '__main__':
    generate_yaml_changelog()
