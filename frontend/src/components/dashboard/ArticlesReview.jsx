import React, { useState, useEffect } from 'react';
import apiClient from '../../utils/axios.jsx';
import {showToast} from "../../utils/toastManager.jsx";
import DocumentPreviewModal from './DocumentPreviewModal.jsx';
import MarkdownPreview from './MarkdownPreview.jsx';

const MediaPreviewModal = ({ mediaItem, onClose }) => {
    if (!mediaItem) return null;

    const { type, src, filename } = mediaItem;

    if (type === 'document') {
        return (
            <DocumentPreviewModal
                src={src}
                filename={filename}
                onClose={onClose}
            />
        );
    }

    return (
        <>
        <div
            className="fixed inset-0 backdrop-blur-sm bg-transparent z-40"
            onClick={onClose}
            aria-hidden="true"
        />
        <div
            className="fixed inset-0 flex items-center justify-center z-50 p-4"
            onClick={onClose}
        >

            <div
                className="relative bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-auto"
                onClick={(e) => e.stopPropagation()}
                role="dialog"
                aria-modal="true"
            >
                <div className="px-6 py-4 border-b border-gray-200 flex justify-between items-center">
                    <h3 className="text-lg font-medium text-gray-900 capitalize">
                        {type} 预览
                    </h3>
                    <button
                        onClick={onClose}
                        className="text-gray-400 hover:text-gray-500 transition-colors"
                        aria-label="关闭"
                    >
                        <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                        </svg>
                    </button>
                </div>

                <div className="p-6">
                    {type === 'image' && (
                        <div className="flex justify-center">
                            <img
                                src={src}
                                alt="预览图片"
                                className="max-w-full max-h-[70vh] object-contain"
                            />
                        </div>
                    )}

                    {type === 'video' && (
                        <div className="flex justify-center">
                            <iframe
                                srcDoc={`
                  <!DOCTYPE html>
                  <html>
                  <head>
                    <style>
                      body { margin: 0; padding: 20px; background: #f3f4f6; }
                      video { max-width: 100%; max-height: 70vh; }
                    </style>
                  </head>
                  <body>
                    <video src="${src}" controls style="width: 100%;"></video>
                  </body>
                  </html>
                `}
                                title="视频预览"
                                className="w-full h-[70vh] border-0"
                            />
                        </div>
                    )}

                    {type === 'audio' && (
                        <div className="flex justify-center">
                            <iframe
                                srcDoc={`
                  <!DOCTYPE html>
                  <html>
                  <head>
                    <style>
                      body { margin: 0; padding: 20px; background: #f3f4f6; display: flex; justify-content: center; align-items: center; height: 100%; }
                      audio { width: 100%; }
                    </style>
                  </head>
                  <body>
                    <audio src="${src}" controls></audio>
                  </body>
                  </html>
                `}
                                title="音频预览"
                                className="w-full h-32 border-0"
                            />
                        </div>
                    )}

                    {type === 'archive' && (
                        <div className="text-center py-10">
                            <div className="mx-auto bg-gray-100 p-6 rounded-lg max-w-md">
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-16 w-16 mx-auto text-gray-500 mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 13h6m-3-3v6m5 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                </svg>
                                <h4 className="text-lg font-medium text-gray-900 mb-2">压缩包文件</h4>
                                <p className="text-gray-600 mb-4 truncate">{filename}</p>
                                <a
                                    href={src}
                                    download
                                    className="inline-flex items-center px-4 py-2 bg-blue-500 text-white rounded-md hover:bg-blue-600"
                                >
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                                    </svg>
                                    下载文件
                                </a>
                            </div>
                        </div>
                    )}

                    {type === 'document' && (
                        <div className="text-center py-10">
                            <div className="mx-auto bg-gray-100 p-6 rounded-lg max-w-md">
                                {(() => {
                                    const fileExtension = filename.toLowerCase().split('.').pop();
                                    const isPdf = fileExtension === 'pdf';
                                    const isWord = ['doc', 'docx'].includes(fileExtension);
                                    
                                    let iconColor = 'text-purple-500';
                                    let fileTypeLabel = '文档文件';
                                    
                                    if (isPdf) {
                                        iconColor = 'text-red-500';
                                        fileTypeLabel = 'PDF文档';
                                    } else if (isWord) {
                                        iconColor = 'text-blue-500';
                                        fileTypeLabel = 'Word文档';
                                    }
                                    
                                    return (
                                        <>
                                            <svg xmlns="http://www.w3.org/2000/svg" className={`h-16 w-16 mx-auto ${iconColor} mb-4`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                            </svg>
                                            <h4 className="text-lg font-medium text-gray-900 mb-2">{fileTypeLabel}</h4>
                                            <p className="text-gray-600 mb-4 truncate">{filename}</p>
                                            {(isPdf || isWord) && (
                                                <a
                                                    href={`https://docs.google.com/gview?url=${encodeURIComponent(window.location.origin + src)}&embedded=true`}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="inline-flex items-center px-4 py-2 bg-blue-500 text-white rounded-md hover:bg-blue-600 mb-2 mr-2"
                                                >
                                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                                                    </svg>
                                                    在线预览
                                                </a>
                                            )}
                                            <a
                                                href={src}
                                                download
                                                className="inline-flex items-center px-4 py-2 bg-blue-500 text-white rounded-md hover:bg-blue-600"
                                            >
                                                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                                                </svg>
                                                下载文件
                                            </a>
                                        </>
                                    );
                                })()}
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
        </>
    );
};

const MEDIA_TYPE_LABELS = {
    image: '图片',
    video: '视频',
    audio: '音频',
    archive: '压缩包',
    document: '文档',
};

const preparePreviewContent = (content) => {
    if (!content) return '';
    return content
        .replace(/(<(audio|archive|document)\b[^>]*>[\s\S]*?<\/\2>)/gi, '\n\n<div>$1</div>\n\n')
        .replace(/(<(audio|archive|document)\b[^>]*\/>)/gi, '\n\n<div>$1</div>\n\n');
};

export default function ArticlesReview() {
    const [articles, setArticles] = useState([]);
    const [loading, setLoading] = useState(true);
    const [currentPage, setCurrentPage] = useState(1);
    const [totalPages, setTotalPages] = useState(0);
    const [totalItems, setTotalItems] = useState(0);
    const [jumpPage, setJumpPage] = useState('');
    const [pageSize] = useState(10);
    const [selectedArticle, setSelectedArticle] = useState(null);
    const [showDetail, setShowDetail] = useState(false);
    const [articleDetail, setArticleDetail] = useState(null);
    const [detailLoading, setDetailLoading] = useState(false);
    const [reviewMode, setReviewMode] = useState('pending');
    const [selectedMedia, setSelectedMedia] = useState(null);
    const [showMediaPreview, setShowMediaPreview] = useState(false);

    useEffect(() => {
        fetchArticles(currentPage, pageSize);
    }, [currentPage, pageSize, reviewMode]);

    const fetchArticles = async (page, size) => {
        setLoading(true);
        try {
            const endpoint = reviewMode === 'pending'
                ? '/articlereview/getarticlelist'
                : '/articlereview/getallarticles';

            const res = await apiClient.get(endpoint, {
                params: { page, size }
            });

            const response = res;
            if (response && response.code === 200 && response.data && Array.isArray(response.data.articles)) {
                setArticles(response.data.articles);
                const total = response.data.total || response.data.articles.length;
                setTotalItems(total);
                setTotalPages(response.data.totalPages || Math.ceil(total / (response.data.size || size)));
            } else {
                setArticles([]);
                setTotalPages(0);
            }
        } catch (error) {
            console.error('获取文章列表失败:', error);
            setArticles([]);
            setTotalPages(0);
        } finally {
            setLoading(false);
        }
    };

    const handlePageChange = (newPage) => {
        if (newPage < 1 || newPage > totalPages) return;
        setCurrentPage(newPage);
    };

    const handleJumpPage = (e) => {
        e.preventDefault();
        const pageNum = parseInt(jumpPage);
        if (!isNaN(pageNum) && pageNum >= 1 && pageNum <= totalPages) {
            handlePageChange(pageNum);
            setJumpPage('');
        }
    };

    const handleViewDetail = async (articleId) => {
        setDetailLoading(true);
        setShowDetail(true);
        setSelectedArticle(articleId);

        try {
            const res = await apiClient.get('/articlereview/getarticlecontent', {
                params: { articleId }
            });

            const response = res;

            if (response && response.code === 200 && response.data) {
                setArticleDetail(response.data);
            } else {
                setArticleDetail(null);
            }
        } catch (error) {
            console.error('获取文章详情失败:', error);
            setArticleDetail(null);
        } finally {
            setDetailLoading(false);
        }
    };

    const handleStatusChange = async (articleId, status) => {
        try {
            const res = await apiClient.post('/articlereview/articlestatus', {
                articleId,
                status
            });
            const response = res;

            if (response && response.code === 200 && response.data && response.data.success) {
                setArticles(prev => prev.map(article =>
                    article.article_id === articleId
                        ? { ...article, status }
                        : article
                ));

                if (articleDetail && articleDetail.article_id === articleId) {
                    setArticleDetail(prev => ({ ...prev, status }));
                }

                showToast('文章状态更新成功');

                if (status !== 3) {
                    setShowDetail(false);
                    setSelectedArticle(null);
                    setArticleDetail(null);
                    fetchArticles(currentPage, pageSize);
                }
            } else {
                throw new Error('后端返回失败或 success=false');
            }
        } catch (error) {
            console.error('更新文章状态失败:', error);
            showToast('更新文章状态失败');
        }
    };

    const articleReviewDeleteArticle = async (articleId) => {
        try {
            const res = await apiClient.post('/articlereview/articlereviewdeletearticle', {
                articleId
            });

            const response = res;

            if (response && response.code === 200 && response.data && response.data.success) {
                setArticles(prev => prev.filter(article => article.article_id !== articleId));

                if (articleDetail && articleDetail.article_id === articleId) {
                    setShowDetail(false);
                    setSelectedArticle(null);
                    setArticleDetail(null);
                }

                showToast('文章删除成功');
            } else {
                throw new Error('后端返回失败或 success=false');
            }
        } catch (error) {
            console.error('删除文章失败:', error);
            showToast('删除文章失败');
        }
    };
    const handleCloseDetail = () => {
        setShowDetail(false);
        setSelectedArticle(null);
        setArticleDetail(null);
    };

    const toggleReviewMode = () => {
        setReviewMode(prevMode => prevMode === 'pending' ? 'all' : 'pending');
        setCurrentPage(1);
    };

    // 解析文章内容中的资源文件
    const parseMediaFromContent = (content) => {
        if (!content) return [];

        const mediaItems = [];

        const imageRegex = /!\[([^\]]*)\]\(([^)]+)\)/g;
        let match;
        while ((match = imageRegex.exec(content)) !== null) {
            mediaItems.push({
                type: 'image',
                src: match[2],
                filename: match[1]
            });
        }

        // 视频格式
        const videoRegex = /<video\s+src=["']([^"']+)["'][^>]*>/gi;
        while ((match = videoRegex.exec(content)) !== null) {
            mediaItems.push({
                type: 'video',
                src: match[1],
                filename: 'video'
            });
        }

        // 音频格式
        const audioRegex = /<audio\s+src=["']([^"']+)["'][^>]*>/gi;
        while ((match = audioRegex.exec(content)) !== null) {
            mediaItems.push({
                type: 'audio',
                src: match[1],
                filename: match.input.match(/data-filename=["']([^"']+)["']/)?.[1] || 'audio'
            });
        }

        // 压缩包格式
        const archiveRegex = /<archive\s+src=["']([^"']+)["']\s+data-filename=["']([^"']+)["']\s*\/?>/gi;
        while ((match = archiveRegex.exec(content)) !== null) {
            mediaItems.push({
                type: 'archive',
                src: match[1],
                filename: match[2]
            });
        }

        // 文档格式
        const documentRegex = /<document\s+src=["']([^"']+)["']\s+data-filename=["']([^"']+)["']\s*\/?>/gi;
        while ((match = documentRegex.exec(content)) !== null) {
            mediaItems.push({
                type: 'document',
                src: match[1],
                filename: match[2]
            });
        }

        return mediaItems;
    };

    const handleMediaClick = (mediaItem) => {
        setSelectedMedia(mediaItem);
        setShowMediaPreview(true);
    };

    useEffect(() => {
        if (!showDetail) return;
        const handleKeyDown = (event) => {
            if (event.key === 'Escape') {
                handleCloseDetail();
            }
        };
        document.addEventListener('keydown', handleKeyDown);
        return () => document.removeEventListener('keydown', handleKeyDown);
    }, [showDetail]);

    const detailMedia = articleDetail ? parseMediaFromContent(articleDetail.article_content) : [];

    if (loading) {
        return (
            <div className="bg-white rounded-lg shadow-sm p-6">
                <div className="flex justify-between items-center mb-6">
                    <h2 className="text-xl font-semibold text-gray-900">文章审核</h2>
                </div>
                <div className="flex justify-center items-center h-64">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
                </div>
            </div>
        );
    }

    return (
        <div className="bg-white rounded-lg shadow-sm p-6">
            <div className="flex justify-between items-center mb-6">
                <h2 className="text-xl font-semibold text-gray-900">文章审核</h2>
                <button
                    onClick={toggleReviewMode}
                    className="px-4 py-2 bg-blue-500 text-white rounded-md hover:bg-blue-600"
                >
                    {reviewMode === 'pending' ? '查看全部文章' : '仅查看待审核'}
                </button>
            </div>

            {articles.length === 0 ? (
                <div className="text-center py-12">
                    <p className="text-gray-500">
                        {reviewMode === 'pending'
                            ? '暂无需要审核的文章'
                            : '暂无文章'}
                    </p>
                </div>
            ) : (
                <>
                    <div className="overflow-x-auto">
                        <table className="min-w-full divide-y divide-gray-200">
                            <thead className="bg-gray-50">
                            <tr>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                    封面图
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                    文章标题
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                    作者
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                    分类
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                    标签
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                    创建时间
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                    状态
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                    操作
                                </th>
                            </tr>
                            </thead>
                            <tbody className="bg-white divide-y divide-gray-200">
                            {articles.map((article) => (
                                <tr key={article.article_id} className={selectedArticle === article.article_id ? 'bg-blue-50' : ''}>
                                    <td className="px-6 py-4 whitespace-nowrap">
                                        {article.article_cover ? (
                                            <div className="relative group w-20 h-20">
                                                <div className="w-full h-full overflow-hidden rounded-md">
                                                    <img
                                                        src={article.article_cover}
                                                        alt="封面图"
                                                        className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-110"
                                                    />
                                                </div>
                                                <div
                                                    className="absolute inset-0
               flex items-center justify-center
               opacity-0 group-hover:opacity-100
               cursor-pointer
               transition-opacity duration-200"
                                                    onClick={() => handleMediaClick({type: 'image', src: article.article_cover, filename: 'cover'})}
                                                >
                                                    <svg
                                                        xmlns="http://www.w3.org/2000/svg"
                                                        className="h-8 w-8 text-white pointer-events-none"
                                                        fill="none"
                                                        viewBox="0 0 24 24"
                                                        stroke="currentColor"
                                                    >
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                                                    </svg>
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="w-20 h-20 bg-gray-200 rounded-md flex items-center justify-center">
                                                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                                </svg>
                                            </div>
                                        )}
                                    </td>
                                    <td className="px-6 py-4 max-w-xs" style={{ width: '20rem' }}>
                                        <div
                                            className="text-sm font-medium text-gray-900 truncate"
                                            title={article.article_name}
                                        >
                                            {article.article_name}
                                        </div>
                                        <div
                                            className="text-sm text-gray-500 truncate"
                                            title={article.excerpt || '无摘要'}
                                        >
                                            {article.excerpt || '无摘要'}
                                        </div>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                                        {article.author_name}
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                                        {article.category}
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                                        {article.tag}
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                                        {new Date(article.create_time).toLocaleDateString()}
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                                        <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                                            article.status === 1 ? 'bg-green-100 text-green-800' :
                                            article.status === 2 ? 'bg-yellow-100 text-yellow-800' :
                                            article.status === 3 ? 'bg-blue-100 text-blue-800' :
                                            article.status === 0 ? 'bg-gray-100 text-gray-800' :
                                            'bg-red-100 text-red-800'
                                        }`}>
                                            {article.status === 1 ? '已发布' :
                                             article.status === 2 ? '未发布' :
                                             article.status === 3 ? '待审核' :
                                             article.status === 0 ? '已删除' : '违规'}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                                        <button
                                            onClick={() => handleViewDetail(article.article_id)}
                                            className="text-blue-600 hover:text-blue-900 mr-3"
                                        >
                                            查看
                                        </button>
                                        {reviewMode === 'all' && article.status !== 3 && (
                                            <>
                                                <button
                                                    onClick={() => handleStatusChange(article.article_id, 3)}
                                                    className="text-yellow-600 hover:text-yellow-900 mr-3"
                                                >
                                                    设为待审核
                                                </button>
                                                <button
                                                    onClick={() => handleStatusChange(article.article_id, 4)}
                                                    className="text-red-600 hover:text-red-900 mr-3"
                                                    disabled={article.status === 4}
                                                >
                                                    标记违规
                                                </button>
                                                <button
                                                    onClick={() => articleReviewDeleteArticle(article.article_id)}
                                                    className="text-red-600 hover:text-red-900"
                                                >
                                                    删除文章
                                                </button>
                                            </>
                                        )}
                                    </td>
                                </tr>
                            ))}
                            </tbody>
                        </table>
                    </div>

                    {totalPages > 1 && (
                        <div className="flex items-center justify-between border-t border-gray-200 bg-white px-4 py-3 sm:px-6 mt-4">
                            <div className="flex flex-1 justify-between sm:hidden">
                                <button
                                    onClick={() => handlePageChange(currentPage - 1)}
                                    disabled={currentPage === 1}
                                    className="relative inline-flex items-center rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                                >
                                    上一页
                                </button>
                                <button
                                    onClick={() => handlePageChange(currentPage + 1)}
                                    disabled={currentPage === totalPages}
                                    className="relative ml-3 inline-flex items-center rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                                >
                                    下一页
                                </button>
                            </div>
                            <div className="hidden sm:flex sm:flex-1 sm:items-center sm:justify-between">
                                <div>
                                    <p className="text-sm text-gray-700">
                                        显示第 <span className="font-medium">{(currentPage - 1) * pageSize + 1}</span> 到 <span className="font-medium">{Math.min(currentPage * pageSize, totalItems)}</span> 条结果,共 <span className="font-medium">{totalItems}</span> 条
                                    </p>
                                </div>
                                <div className="flex items-center gap-4">
                                    <nav className="isolate inline-flex -space-x-px rounded-md shadow-sm" aria-label="Pagination">
                                        <button
                                            onClick={() => handlePageChange(1)}
                                            disabled={currentPage === 1}
                                            className="relative inline-flex items-center rounded-l-md px-2 py-2 text-gray-400 ring-1 ring-inset ring-gray-300 hover:bg-gray-50 focus:z-20 focus:outline-offset-0 disabled:opacity-50"
                                        >
                                            <span className="sr-only">首页</span>
                                            <svg className="h-5 w-5" fill="currentColor" viewBox="0 0 20 20">
                                                <path fillRule="evenodd" d="M15.707 15.707a1 1 0 01-1.414 0l-5-5a1 1 0 010-1.414l5-5a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 010 1.414zm-6 0a1 1 0 01-1.414 0l-5-5a1 1 0 010-1.414l5-5a1 1 0 011.414 1.414L5.414 10l4.293 4.293a1 1 0 010 1.414z" clipRule="evenodd" />
                                            </svg>
                                        </button>

                                        <button
                                            onClick={() => handlePageChange(currentPage - 1)}
                                            disabled={currentPage === 1}
                                            className="relative inline-flex items-center px-2 py-2 text-gray-400 ring-1 ring-inset ring-gray-300 hover:bg-gray-50 focus:z-20 focus:outline-offset-0 disabled:opacity-50"
                                        >
                                            <span className="sr-only">上一页</span>
                                            <svg className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                                                <path fillRule="evenodd" d="M12.79 5.23a.75.75 0 01-.02 1.06L8.832 10l3.938 3.71a.75.75 0 11-1.04 1.08l-4.5-4.25a.75.75 0 010-1.08l4.5-4.25a.75.75 0 011.06.02z" clipRule="evenodd" />
                                            </svg>
                                        </button>

                                        {(() => {
                                            const delta = 2;
                                            const range = [];
                                            for (let i = Math.max(2, currentPage - delta); i <= Math.min(totalPages - 1, currentPage + delta); i++) {
                                                range.push(i);
                                            }

                                            if (currentPage - delta > 2) {
                                                range.unshift('...');
                                            }
                                            if (currentPage + delta < totalPages - 1) {
                                                range.push('...');
                                            }

                                            return [
                                                1,
                                                ...range,
                                                totalPages
                                            ].map((page, index) => (
                                                <button
                                                    key={index}
                                                    onClick={() => typeof page === 'number' && handlePageChange(page)}
                                                    disabled={page === '...' || page === currentPage}
                                                    className={`relative inline-flex items-center px-4 py-2 text-sm font-semibold ${
                                                        page === currentPage
                                                            ? 'z-10 bg-blue-600 text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600'
                                                            : page === '...'
                                                                ? 'text-gray-700'
                                                                : 'text-gray-900 ring-1 ring-inset ring-gray-300 hover:bg-gray-50'
                                                    }`}
                                                >
                                                    {page}
                                                </button>
                                            ));
                                        })()}

                                        <button
                                            onClick={() => handlePageChange(currentPage + 1)}
                                            disabled={currentPage === totalPages}
                                            className="relative inline-flex items-center px-2 py-2 text-gray-400 ring-1 ring-inset ring-gray-300 hover:bg-gray-50 focus:z-20 focus:outline-offset-0 disabled:opacity-50"
                                        >
                                            <span className="sr-only">下一页</span>
                                            <svg className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                                                <path fillRule="evenodd" d="M7.21 14.77a.75.75 0 01.02-1.06L11.168 10 7.23 6.29a.75.75 0 111.04-1.08l4.5 4.25a.75.75 0 010 1.08l-4.5 4.25a.75.75 0 01-1.06-.02z" clipRule="evenodd" />
                                            </svg>
                                        </button>

                                        <button
                                            onClick={() => handlePageChange(totalPages)}
                                            disabled={currentPage === totalPages}
                                            className="relative inline-flex items-center rounded-r-md px-2 py-2 text-gray-400 ring-1 ring-inset ring-gray-300 hover:bg-gray-50 focus:z-20 focus:outline-offset-0 disabled:opacity-50"
                                        >
                                            <span className="sr-only">末页</span>
                                            <svg className="h-5 w-5" fill="currentColor" viewBox="0 0 20 20">
                                                <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0l5 5a1 1 0 010 1.414l-5 5a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414zm6 0a1 1 0 011.414 0l5 5a1 1 0 010 1.414l-5 5a1 1 0 01-1.414-1.414L14.586 10l-4.293-4.293a1 1 0 010-1.414z" clipRule="evenodd" />
                                            </svg>
                                        </button>
                                    </nav>

                                    <form onSubmit={handleJumpPage} className="flex items-center gap-2">
                                        <span className="text-sm text-gray-700">跳转到</span>
                                        <input
                                            type="number"
                                            min="1"
                                            max={totalPages}
                                            value={jumpPage}
                                            onChange={(e) => setJumpPage(e.target.value)}
                                            className="w-16 px-2 py-1.5 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                                            placeholder="页码"
                                        />
                                        <button
                                            type="submit"
                                            className="px-3 py-1.5 text-sm bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors duration-200"
                                        >
                                            跳转
                                        </button>
                                    </form>
                                </div>
                            </div>
                        </div>
                    )}
                </>
            )}

            {showDetail && (
                <>
                <div
                    className="fixed inset-0 backdrop-blur-sm bg-transparent z-40"
                    onClick={handleCloseDetail}
                    aria-hidden="true"
                />
                <div
                    className="fixed inset-0 flex items-center justify-center z-50 p-4"
                    onClick={handleCloseDetail}
                >
                    <div
                        className="relative bg-white rounded-xl shadow-2xl w-full max-w-5xl h-[82vh] max-h-[860px] min-h-[420px] overflow-hidden flex flex-col"
                        onClick={(e) => e.stopPropagation()}
                        role="dialog"
                        aria-modal="true"
                        aria-label="文章审核"
                    >
                        <div className="h-14 px-6 border-b border-gray-200 flex items-center justify-between shrink-0">
                            <div className="flex items-center gap-2.5 min-w-0">
                                <h3 className="text-base font-semibold text-gray-900">文章审核</h3>
                                {articleDetail && (
                                    <span className={`review-status ${
                                        articleDetail.status === 1 ? 'review-status-published' :
                                            articleDetail.status === 2 ? 'review-status-unpublished' :
                                                articleDetail.status === 3 ? 'review-status-pending' :
                                                    articleDetail.status === 0 ? 'review-status-deleted' : 'review-status-violation'
                                    }`}>
                                        {articleDetail.status === 1 ? '已发布' :
                                            articleDetail.status === 2 ? '未发布' :
                                                articleDetail.status === 3 ? '待审核' :
                                                    articleDetail.status === 0 ? '已删除' : '违规'}
                                    </span>
                                )}
                            </div>
                            <button
                                onClick={handleCloseDetail}
                                className="shrink-0 p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
                                aria-label="关闭"
                            >
                                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                                </svg>
                            </button>
                        </div>

                        {detailLoading ? (
                            <div className="flex-1 flex justify-center items-center">
                                <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-500"></div>
                            </div>
                        ) : articleDetail ? (
                            <div className="flex-1 min-h-0 flex flex-col md:flex-row">
                                <div className="flex-1 min-w-0 md:overflow-y-auto review-scroll">
                                    <div className="max-w-3xl mx-auto px-6 md:px-8 py-7">
                                        {articleDetail.article_cover && (
                                            <div className="mb-5">
                                                <div className="relative inline-block group">
                                                    <img
                                                        src={articleDetail.article_cover}
                                                        alt="文章封面"
                                                        className="max-w-full max-h-64 object-contain rounded-lg border border-gray-200 cursor-pointer transition-transform duration-200 group-hover:scale-[1.01]"
                                                        onClick={() => handleMediaClick({type: 'image', src: articleDetail.article_cover, filename: 'cover'})}
                                                    />
                                                    <div
                                                        className="absolute inset-0 rounded-lg flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                                                        style={{ background: 'rgba(17,24,39,.35)' }}
                                                        onClick={() => handleMediaClick({type: 'image', src: articleDetail.article_cover, filename: 'cover'})}
                                                    >
                                                        <div className="flex items-center gap-2 text-xs font-medium text-gray-900 bg-white/90 px-3 py-1.5 rounded-md shadow">
                                                            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                                                            </svg>
                                                            点击查看大图
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        )}

                                        <h1 className="text-2xl font-bold text-gray-900 leading-snug">
                                            {articleDetail.article_name}
                                        </h1>
                                        <div className="flex flex-wrap items-center gap-2 mt-3 text-xs text-gray-500">
                                            {articleDetail.create_time && (
                                                <span>{String(articleDetail.create_time).replace('T', ' ').slice(0, 16)}</span>
                                            )}
                                            {articleDetail.category && (
                                                <span className="review-meta-pill">{articleDetail.category}</span>
                                            )}
                                            {articleDetail.tag && articleDetail.tag.split(',').filter(Boolean).map(tagName => (
                                                <span key={tagName} className="review-meta-pill">{tagName}</span>
                                            ))}
                                        </div>

                                        {articleDetail.excerpt && (
                                            <div className="review-excerpt rounded-lg p-3.5 mt-6">
                                                <div className="text-[11px] font-semibold text-gray-400 mb-1">摘要</div>
                                                <p className="text-[13px] leading-relaxed break-words whitespace-pre-wrap">
                                                    {articleDetail.excerpt}
                                                </p>
                                            </div>
                                        )}

                                        <div className="review-prose mt-7">
                                            <MarkdownPreview content={preparePreviewContent(articleDetail.article_content || '')} compact />
                                        </div>
                                    </div>
                                </div>

                                <aside className="w-full md:w-[280px] md:shrink-0 border-t md:border-t-0 md:border-l border-gray-200 bg-gray-50 p-5 flex flex-col gap-5 md:overflow-y-auto review-scroll">
                                    {articleDetail.status === 3 ? (
                                        <div>
                                            <div className="text-xs font-semibold text-gray-500 mb-2.5">审核操作</div>
                                            <div className="space-y-2">
                                                <button
                                                    onClick={() => handleStatusChange(articleDetail.article_id, 1)}
                                                    className="w-full px-4 py-2 text-sm font-medium text-white bg-blue-500 rounded-lg hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-colors flex items-center justify-center gap-2"
                                                >
                                                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 6 9 17l-5-5" />
                                                    </svg>
                                                    通过审核
                                                </button>
                                                <button
                                                    onClick={() => handleStatusChange(articleDetail.article_id, 4)}
                                                    className="w-full px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-colors"
                                                >
                                                    标记违规
                                                </button>
                                                <button
                                                    onClick={() => articleReviewDeleteArticle(articleDetail.article_id)}
                                                    className="w-full px-4 py-2 text-sm font-medium rounded-lg review-btn-ghost-danger focus:outline-none focus:ring-2 focus:ring-red-500 transition-colors flex items-center justify-center gap-1.5"
                                                >
                                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                                    </svg>
                                                    删除文章
                                                </button>
                                            </div>
                                            <p className="text-[11px] text-gray-400 leading-relaxed mt-2.5">
                                                通过后文章发布到前台；标记违规将下架文章；删除不可恢复。
                                            </p>
                                        </div>
                                    ) : (
                                        <div>
                                            <div className="text-xs font-semibold text-gray-500 mb-2.5">审核操作</div>
                                            <button
                                                onClick={handleCloseDetail}
                                                className="w-full px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-100 transition-colors"
                                            >
                                                关闭
                                            </button>
                                        </div>
                                    )}

                                    <div className="border-t border-gray-200 pt-4">
                                        <div className="text-xs font-semibold text-gray-500 mb-3">文章信息</div>
                                        <dl className="space-y-2.5 text-[13px]">
                                            <div className="flex justify-between gap-3">
                                                <dt className="text-gray-400 shrink-0">创建时间</dt>
                                                <dd className="text-gray-700 text-right">
                                                    {articleDetail.create_time ? String(articleDetail.create_time).replace('T', ' ').slice(0, 16) : '—'}
                                                </dd>
                                            </div>
                                            <div className="flex justify-between gap-3">
                                                <dt className="text-gray-400 shrink-0">分类</dt>
                                                <dd className="text-gray-700 text-right truncate">{articleDetail.category || '—'}</dd>
                                            </div>
                                            <div className="flex justify-between gap-3">
                                                <dt className="text-gray-400 shrink-0">标签</dt>
                                                <dd className="text-gray-700 text-right break-words">{articleDetail.tag || '—'}</dd>
                                            </div>
                                            <div className="flex justify-between gap-3">
                                                <dt className="text-gray-400 shrink-0">正文字数</dt>
                                                <dd className="text-gray-700 text-right">{(articleDetail.article_content || '').length}</dd>
                                            </div>
                                        </dl>
                                    </div>

                                    <div className="border-t border-gray-200 pt-4">
                                        <div className="flex items-center justify-between mb-2">
                                            <span className="text-xs font-semibold text-gray-500">附件</span>
                                            <span className="review-meta-pill">{detailMedia.length}</span>
                                        </div>
                                        {detailMedia.length > 0 ? (
                                            <div className="space-y-1">
                                                {detailMedia.map((item, idx) => (
                                                    <button
                                                        key={idx}
                                                        type="button"
                                                        onClick={() => handleMediaClick(item)}
                                                        className="w-full flex items-center gap-2.5 p-1.5 -mx-1.5 rounded-lg hover:bg-gray-100 transition-colors text-left"
                                                    >
                                                        {item.type === 'image' ? (
                                                            <div className="review-attachment-thumb image overflow-hidden">
                                                                <img
                                                                    src={item.src}
                                                                    alt={item.filename}
                                                                    className="w-full h-full object-cover"
                                                                    onError={(e) => {
                                                                        e.target.onerror = null;
                                                                        e.target.src = "/fallback-image.svg";
                                                                    }}
                                                                />
                                                            </div>
                                                        ) : (
                                                            <div className={`review-attachment-thumb ${item.type}`}>
                                                                {item.type === 'video' && (
                                                                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                                                                    </svg>
                                                                )}
                                                                {item.type === 'audio' && (
                                                                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3" />
                                                                    </svg>
                                                                )}
                                                                {item.type === 'archive' && (
                                                                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4" />
                                                                    </svg>
                                                                )}
                                                                {item.type === 'document' && (
                                                                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                                                    </svg>
                                                                )}
                                                            </div>
                                                        )}
                                                        <div className="flex-1 min-w-0">
                                                            <div className="text-xs font-medium text-gray-700 truncate">{item.filename}</div>
                                                            <div className="text-[11px] text-gray-400">{MEDIA_TYPE_LABELS[item.type] || item.type}</div>
                                                        </div>
                                                    </button>
                                                ))}
                                            </div>
                                        ) : (
                                            <p className="text-xs text-gray-400">暂无附件</p>
                                        )}
                                    </div>
                                </aside>
                            </div>
                        ) : (
                            <div className="flex-1 flex flex-col justify-center items-center">
                                <svg className="w-12 h-12 text-gray-400 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                </svg>
                                <p className="text-gray-500">无法加载文章详情</p>
                            </div>
                        )}
                    </div>
                </div>
                </>
            )}

            {showMediaPreview && selectedMedia && (
                <MediaPreviewModal
                    mediaItem={selectedMedia}
                    onClose={() => {
                        setShowMediaPreview(false);
                        setSelectedMedia(null);
                    }}
                />
            )}
        </div>
    );
}