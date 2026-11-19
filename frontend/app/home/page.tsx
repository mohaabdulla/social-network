'use client'

import { useRouter } from 'next/navigation'
import { useState, useEffect } from 'react'
import Link from 'next/link'
import {
  ArrowUpRightIcon,
  ChatBubbleLeftRightIcon,
  NewspaperIcon,
  PencilSquareIcon,
  PhotoIcon,
  PlusIcon,
  TrashIcon,
  UserGroupIcon,
  UsersIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline'
import './home-design.css'
import Sidebar from '../../components/Sidebar'
import { WebSocketClient } from '../webscoket/websocket'
import { redirectBasedOnSession } from '../../utils/session'

interface Author {
  firstName: string
  lastName: string
  nickname: string
  avatar: string
}

interface Comment {
  id: number
  postId: number
  userId: number
  content: string
  image?: string
  createdAt: string
  author: {
    firstName: string
    lastName: string
    nickname?: string
    avatar?: string
  }
}

interface Post {
  id: number
  userId: number
  content: string
  image: string
  privacy: string
  createdAt: string
  author: Author
  likeCount: number
  isLiked: boolean
  comments?: Comment[]
  showComments?: boolean
}

interface User {
  id: number
  firstName: string
  lastName: string
  email: string
  nickname?: string
}

export default function Home() {
  const router = useRouter()
  const [username, setUsername] = useState('')
  const [userId, setUserId] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [posts, setPosts] = useState<Post[]>([])
  const [postsLoading, setPostsLoading] = useState(false)
  const [wsClient, setWsClient] = useState<WebSocketClient | null>(null)
  const [commentInputs, setCommentInputs] = useState<{[key: number]: string}>({})
  const [submittingComment, setSubmittingComment] = useState<{[key: number]: boolean}>({})
  const [newComments, setNewComments] = useState<{[postId: number]: string}>({})
  const [commentFileInputs, setCommentFileInputs] = useState<{[postId: number]: HTMLInputElement | null}>({});
  const [commentImageFiles, setCommentImageFiles] = useState<{[key: number]: File | null}>({});
  const [expandedPosts, setExpandedPosts] = useState<{[postId: number]: boolean}>({});

  // Initialize WebSocket connection
  useEffect(() => {
    // Only create a WebSocket connection if we have user data
    if (userId) {
        console.log('Getting WebSocket client for user', userId);
        
        const client = WebSocketClient.getInstance();
        
        // Add message handlers for notifications, new posts, etc.
        client.addMessageHandler('private_message', (content) => {
            // Handle incoming private messages
            console.log('Received private message:', content);
            // You could show a notification or update a message counter
        });
        
        client.addMessageHandler('new_post', (content) => {
            // Handle new posts from followed users
            console.log('New post notification:', content);
            // You could refresh the posts or add the new post to the list
            fetchPosts();
        });
        
        // Don't call connect() here - it's handled by getInstance
        
        setWsClient(client);
    }
    
    // No cleanup needed - we want to keep the connection alive
  }, [userId]); // Only depend on userId

  useEffect(() => {
    redirectBasedOnSession(router, true)
      .then(() => fetchUserData())
      .catch(() => {
        // If there's an error, the redirect will handle it
        setLoading(false)
      })
  }, [router])

  const fetchUserData = async () => {
    try {
      // Fetch user data from the backend
      const response = await fetch('http://localhost:8080/profile', {
        method: 'GET',
        credentials: 'include'
      })

      if (!response.ok) {
        if (response.status === 401) {
          // Unauthorized, redirect to login
          router.push('/')
          return
        }
        throw new Error('Failed to fetch user data')
      }

      const data = await response.json()
      
      // Set the username based on the user's first name or nickname
      if (data.user) {
        setUsername(data.user.nickname || data.user.firstName)
        setUserId(data.user.id)
      }
    } catch (error: any) {
      console.error('Error fetching user data:', error)
      setError(error.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    // Only fetch posts if we have a user ID
    if (userId) {
      fetchPosts()
    }
  }, [userId])

  const fetchPosts = async () => {
    setPostsLoading(true)
    try {
      const response = await fetch('http://localhost:8080/posts?page=1', {
        method: 'GET',
        credentials: 'include'
      })

      if (!response.ok) {
        throw new Error('Failed to fetch posts')
      }

      const data = await response.json()
      if (data.success && data.posts) {
        // Initialize posts with showComments property set to false
        const postsWithCommentState = data.posts.map((post: Post) => ({
          ...post,
          showComments: false,
          comments: []
        }))
        setPosts(postsWithCommentState)
      }
    } catch (error: any) {
      console.error('Error fetching posts:', error)
    } finally {
      setPostsLoading(false)
    }
  }

  const fetchComments = async (postId: number) => {
    try {
      console.log(`Fetching comments for post ${postId}`);
      const response = await fetch(`http://localhost:8080/comments?postId=${postId}`, {
        method: 'GET',
        credentials: 'include'
      });
      
      if (response.status === 404) {
        console.warn(`Post ${postId} not found`);
        return;
      }
      
      if (!response.ok) {
        console.error(`Error response: ${response.status} ${response.statusText}`);
        throw new Error('Failed to fetch comments');
      }
      
      const data = await response.json();
      console.log(`Received comments for post ${postId}:`, data);
      
      if (data.success) {
        setPosts(prevPosts => 
          prevPosts.map(post => 
            post.id === postId ? { ...post, comments: data.comments || [] } : post
          )
        );
      }
    } catch (error) {
      console.error('Error fetching comments:', error);
    }
  };

  const toggleComments = (postId: number) => {
    setPosts(prevPosts => 
      prevPosts.map(post => {
        if (post.id === postId) {
          const newShowComments = !post.showComments;
          
          // If we're showing comments and haven't loaded them yet, fetch them
          if (newShowComments && (!post.comments || post.comments.length === 0)) {
            fetchComments(postId);
          }
          
          return { ...post, showComments: newShowComments };
        }
        return post;
      })
    );
  };

  const handleCommentChange = (postId: number, value: string) => {
    setCommentInputs(prev => ({ ...prev, [postId]: value }))
  }

  const handleCommentFileChange = (postId: number, e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      console.log('File selected:', e.target.files[0].name);
      setCommentImageFiles(prev => ({
        ...prev,
        [postId]: e.target.files![0]
      }));
    }
  };

  const handleAddComment = async (postId: number) => {
    const commentText = newComments[postId] || ''

    if (commentText.trim() === '' && !commentImageFiles[postId]) {
      return; // Don't submit empty comments without images
    }

    // Validate comment length
    if (commentText.length > 100) {
      console.error('Comment exceeds maximum length of 100 characters')
      return
    }

    setSubmittingComment(prev => ({ ...prev, [postId]: true }));

    try {
      console.log(`Adding comment to post ${postId}: ${newComments[postId]}`);
      console.log('With image file:', commentImageFiles[postId]?.name);
      
      // Create FormData for the request
      const formData = new FormData();
      formData.append('content', newComments[postId] || '');
      
      // Add image if available
      if (commentImageFiles[postId]) {
        formData.append('image', commentImageFiles[postId]);
      }
      
      // Log the form data to verify it's correctly formed
      console.log('Form data entries:');
      for (let [key, value] of formData.entries()) {
        console.log(`${key}: ${value instanceof File ? value.name : value}`);
      }
      
      const response = await fetch(`http://localhost:8080/comments?postId=${postId}`, {
        method: 'POST',
        credentials: 'include',
        // Don't set Content-Type header manually - let the browser set it with the boundary
        body: formData,
      });
      
      if (!response.ok) {
        const errorText = await response.text();
        console.error(`Error response: ${response.status} ${response.statusText}`, errorText);
        throw new Error('Failed to add comment');
      }
      
      const data = await response.json();
      console.log('Comment submission response:', data);
      
      if (data.success && data.comment) {
        // Update the comments for this post
        setPosts(prevPosts => 
          prevPosts.map(post => {
            if (post.id === postId) {
              const currentComments = post.comments || [];
              return { 
                ...post, 
                comments: [...currentComments, data.comment] 
              };
            }
            return post;
          })
        );
        
        // Clear the new comment input and image
        setNewComments(prev => ({
          ...prev,
          [postId]: ''
        }));
        setCommentImageFiles(prev => ({
          ...prev,
          [postId]: null
        }));
      }
    } catch (error) {
      console.error('Error adding comment:', error);
    } finally {
      setSubmittingComment(prev => ({ ...prev, [postId]: false }));
    }
  };

  const handleLogout = async () => {
    try {
      const response = await fetch('http://localhost:8080/logout', {
        method: 'POST',
        credentials: 'include'
      })
  
      if (response.ok) {
        // Close WebSocket connection before logout
        const client = WebSocketClient.getInstance();
        if (client.socket) {
          client.socket.close(1000, "User logged out");
        }
        
        // Reset the singleton instance using the proper method
        WebSocketClient.resetInstance();
        
        // Clear any stored tokens
        localStorage.removeItem('sessionToken');
        
        router.push('/')
      } else {
        console.error('Error logging out')
      }
    } catch (error) {
      console.error('Logout failed:', error)
    }
  }  

  const navigateToCreatePost = () => {
    router.push('/create-post')
  }

  const handleDeletePost = async (postId: number) => {
    if (confirm('Are you sure you want to delete this post?')) {
      try {
        const response = await fetch(`http://localhost:8080/posts?id=${postId}`, {
          method: 'DELETE',
          credentials: 'include',
        })
        
        if (!response.ok) {
          throw new Error('Failed to delete post')
        }
        
        // Remove the deleted post from state
        setPosts(posts.filter(post => post.id !== postId))
      } catch (err: any) {
        console.error('Error deleting post:', err)
      }
    }
  }

  const formatDate = (dateString: string) => {
    const date = new Date(dateString)
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  const togglePostExpansion = (postId: number) => {
    setExpandedPosts(prev => ({
      ...prev,
      [postId]: !prev[postId]
    }))
  }

  const truncateText = (text: string, maxLength: number = 300) => {
    if (text.length <= maxLength) return text
    return text.substring(0, maxLength) + '...'
  }

  if (loading) return <div className="home-page home-feed-page"><div className="home-state" role="status"><span className="loading-spinner" aria-hidden="true" />Loading your feed...</div></div>
  if (error) return <div className="home-page home-feed-page"><div className="home-state home-error" role="alert">Error: {error}</div></div>

  return (
    <div className="home-page home-feed-page">
      <Sidebar activePage="home" />
      
      <main className="main-content">
        <header className="home-heading">
          <div>
            <p className="home-eyebrow">YOUR EVERYDAY CONNECTIONS</p>
            <h1>Home</h1>
            <p className="home-greeting">Good to see you{username ? `, ${username}` : ''}. Catch up with your people.</p>
          </div>
          <Link href="/profile" className="home-profile-link" aria-label="View your profile">
            {username.charAt(0).toUpperCase() || 'U'}
          </Link>
        </header>
        <div className="dashboard">
          <section className="card feed-card" aria-labelledby="feed-title">
            <div className="feed-header">
              <div>
                <h2 id="feed-title" className="card-title">Your feed</h2>
                <p className="feed-description">The latest thoughts, moments, and conversations.</p>
              </div>
              <button 
                className="primary-button create-post-btn" 
                onClick={navigateToCreatePost}
              >
                <PlusIcon className="home-icon" aria-hidden="true" />
                Create post
              </button>
            </div>
            
            <div className="posts-container">
              {postsLoading ? (
                <div className="loading-posts" role="status">
                  <div className="loading-spinner" aria-hidden="true"></div>
                  <p>Loading posts...</p>
                </div>
              ) : posts.length > 0 ? (
                posts.map(post => (
                  <article key={post.id} className="post-card">
                    <header className="post-header">
                      <button
                        type="button"
                        className="post-author" 
                        onClick={() => router.push(`/profile/${post.userId}`)}
                      >
                        <div className="author-avatar">
                          {post.author.avatar ? (
                            <img
                              src={post.author.avatar.startsWith('http') ? post.author.avatar : `http://localhost:8080${encodeURI(post.author.avatar.replace(/\\/g, '/'))}`}
                              alt={`${post.author.firstName}'s avatar`}
                              className="avatar-img"
                            />
                          ) : (
                            <div className="avatar-placeholder">
                              {post.author.firstName.charAt(0)}
                            </div>
                          )}
                        </div>
                        <div className="author-info">
                          <h3 className="author-name">
                            {post.author.nickname || `${post.author.firstName} ${post.author.lastName}`}
                          </h3>
                          <time className="post-date" dateTime={post.createdAt}>
                            {formatDate(post.createdAt)}
                          </time>
                        </div>
                      </button>
                      
                      {post.userId === userId && (
                        <div className="post-actions">
                          <button 
                            onClick={() => router.push(`/edit-post?id=${post.id}`)}
                            className="edit-post-btn"
                            title="Edit post"
                          >
                            <PencilSquareIcon className="home-icon" aria-hidden="true" />
                            Edit
                          </button>
                          <button 
                            onClick={() => handleDeletePost(post.id)}
                            className="delete-post-btn"
                            title="Delete post"
                          >
                            <TrashIcon className="home-icon" aria-hidden="true" />
                            Delete
                          </button>
                        </div>
                      )}
                    </header>
                    
                    <div className="post-content">
                      {post.content && (
                        <div className="post-text-container">
                          <p className="post-text">
                            {expandedPosts[post.id] || post.content.length <= 300
                              ? post.content
                              : truncateText(post.content, 300)
                            }
                          </p>
                          {post.content.length > 300 && (
                            <button
                              className="read-more-btn"
                              onClick={() => togglePostExpansion(post.id)}
                            >
                              {expandedPosts[post.id] ? 'Show less' : 'Read more'}
                            </button>
                          )}
                        </div>
                      )}
                      {post.image && (
                        <div className="post-image-container">
                          <img
                            src={(() => {
                              if (post.image.startsWith('http')) {
                                return post.image;
                              }
                              // Normalize the path - remove leading ./ and ensure it starts with /
                              let normalizedPath = post.image.replace(/\\/g, '/');
                              if (normalizedPath.startsWith('./')) {
                                normalizedPath = normalizedPath.substring(1); // Remove the dot, keep the slash
                              }
                              if (!normalizedPath.startsWith('/')) {
                                normalizedPath = '/' + normalizedPath;
                              }
                              return `http://localhost:8080${encodeURI(normalizedPath)}`;
                            })()}
                            alt="Post image"
                            className="post-image"
                            onError={(e) => {
                              console.error('Failed to load image:', post.image);
                              console.error('Constructed URL:', (e.target as HTMLImageElement).src);
                            }}
                            onLoad={() => {
                              console.log('Successfully loaded image:', post.image);
                            }}
                          />
                        </div>
                      )}
                    </div>
                    
                    <footer className="post-footer">
                      <div className="post-interactions">
                        <button 
                          className={`interaction-btn comments-btn ${post.showComments ? 'active' : ''}`}
                          onClick={() => toggleComments(post.id)}
                          aria-expanded={!!post.showComments}
                          aria-controls={`comments-${post.id}`}
                        >
                          <ChatBubbleLeftRightIcon className="home-icon" aria-hidden="true" />
                          <span className="interaction-text">
                            {post.showComments ? 'Hide Comments' : `Comments ${post.comments?.length ? `(${post.comments.length})` : ''}`}
                          </span>
                        </button>
                      </div>
                      
                      {post.showComments && (
                        <div id={`comments-${post.id}`} className="comments-section">
                          <div className="comments-header">
                            <h4 className="comments-title">
                              Comments {post.comments?.length ? `(${post.comments.length})` : ''}
                            </h4>
                          </div>
                          
                          <div className="comments-list">
                            {post.comments && post.comments.length > 0 ? (
                              post.comments.map((comment, index) => (
                                <div key={comment.id || index} className="comment-item">
                                  <div className="comment-avatar">
                                    {comment.author?.avatar ? (
                                      <img
                                        src={comment.author.avatar.startsWith('http') ? comment.author.avatar : `http://localhost:8080${comment.author.avatar.replace(/\\/g, '/')}`}
                                        alt={`${comment.author.firstName}'s avatar`}
                                        className="avatar-img"
                                      />
                                    ) : (
                                      <div className="avatar-placeholder">
                                        {comment.author?.firstName?.charAt(0) || 'A'}
                                      </div>
                                    )}
                                  </div>
                                  <div className="comment-content">
                                    <div className="comment-header">
                                      <span className="comment-author">
                                        {comment.author?.nickname || 
                                         `${comment.author?.firstName || 'Anonymous'} ${comment.author?.lastName || ''}`}
                                      </span>
                                      <time className="comment-date" dateTime={comment.createdAt}>
                                        {formatDate(comment.createdAt)}
                                      </time>
                                    </div>
                                    <div className="comment-body">
                                      <p className="comment-text">{comment.content}</p>
                                      {comment.image && (
                                        <div className="comment-image-container">
                                          <img
                                            src={comment.image.startsWith('http') ? comment.image : `http://localhost:8080${comment.image.replace(/\\/g, '/')}`}
                                            alt="Comment image"
                                            className="comment-image"
                                          />
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              ))
                            ) : (
                              <div className="no-comments">
                                <p>No comments yet. Be the first to comment!</p>
                              </div>
                            )}
                          </div>
                          
                          <div className="comment-form-container">
                            <form onSubmit={(e) => {
                              e.preventDefault();
                              handleAddComment(post.id);
                            }} className="comment-form">
                              <div className="comment-input-container">
                                <div className="current-user-avatar">
                                  <div className="avatar-placeholder">
                                    {username.charAt(0).toUpperCase()}
                                  </div>
                                </div>
                                <div className="comment-input-wrapper">
                                  <textarea
                                    aria-label="Write a comment"
                                    value={newComments[post.id] || ''}
                                    onChange={(e) => setNewComments(prev => ({
                                      ...prev,
                                      [post.id]: e.target.value
                                    }))}
                                    placeholder="Write a comment..."
                                    className="comment-input"
                                    rows={2}
                                    maxLength={100}
                                  />
                                  <div className="comment-input-footer">
                                    <div className="comment-actions">
                                      <input
                                        type="file"
                                        accept="image/*"
                                        className="home-visually-hidden comment-file-input"
                                        id={`comment-file-${post.id}`}
                                        onChange={(e) => handleCommentFileChange(post.id, e)}
                                      />
                                      <label htmlFor={`comment-file-${post.id}`} className="comment-image-button" title="Add image" aria-label="Add image to comment">
                                        <PhotoIcon className="home-icon" aria-hidden="true" />
                                      </label>
                                      <div className="comment-char-count">
                                        {(newComments[post.id] || '').length}/100
                                      </div>
                                    </div>
                                    <button 
                                      type="submit" 
                                      className="comment-submit"
                                      disabled={submittingComment[post.id] || (!(newComments[post.id]?.trim()) && !commentImageFiles[post.id])}
                                    >
                                      {submittingComment[post.id] ? (
                                        <span className="submitting">
                                          <span className="spinner"></span>
                                          Posting...
                                        </span>
                                      ) : (
                                        'Post Comment'
                                      )}
                                    </button>
                                  </div>
                                </div>
                              </div>
                              
                              {/* Image preview */}
                              {commentImageFiles[post.id] && (
                                <div className="comment-image-preview">
                                  <div className="preview-container">
                                    <div className="preview-image-wrapper">
                                      <img 
                                        src={URL.createObjectURL(commentImageFiles[post.id]!)} 
                                        alt="Preview" 
                                        className="preview-image" 
                                      />
                                    </div>
                                    <div className="preview-info">
                                      <span className="preview-filename">{commentImageFiles[post.id]?.name}</span>
                                      <button 
                                        type="button" 
                                        className="remove-image-button"
                                        onClick={() => setCommentImageFiles(prev => ({...prev, [post.id]: null}))}
                                        title="Remove image"
                                        aria-label="Remove attached image"
                                      >
                                        <XMarkIcon className="home-icon" aria-hidden="true" />
                                      </button>
                                    </div>
                                  </div>
                                </div>
                              )}
                            </form>
                          </div>
                        </div>
                      )}
                    </footer>
                  </article>
                ))
              ) : (
                <div className="empty-feed">
                  <div className="empty-feed-icon"><NewspaperIcon aria-hidden="true" /></div>
                  <h3>A fresh start for your feed</h3>
                  <p>Share a thought, a small moment, or something worth talking about.</p>
                  <button 
                    className="primary-button"
                    onClick={navigateToCreatePost}
                  >
                    Create Your First Post
                  </button>
                </div>
              )}
            </div>
          </section>
          <aside className="home-aside" aria-label="Explore your community">
            <section className="community-card">
              <div className="community-card-icon"><UserGroupIcon aria-hidden="true" /></div>
              <p className="home-eyebrow">BETTER TOGETHER</p>
              <h2>A little more connected.</h2>
              <p>Your next good conversation starts with the people around you.</p>
              <Link href="/find-friends" className="community-link">
                <UsersIcon className="home-icon" aria-hidden="true" />
                <span>Find your people<small>Meet someone new</small></span>
                <ArrowUpRightIcon className="home-icon" aria-hidden="true" />
              </Link>
              <Link href="/groups" className="community-link">
                <UserGroupIcon className="home-icon" aria-hidden="true" />
                <span>Explore groups<small>Connect over shared interests</small></span>
                <ArrowUpRightIcon className="home-icon" aria-hidden="true" />
              </Link>
            </section>
            <p className="home-aside-note">A place for your people.</p>
          </aside>
        </div>
      </main>
    </div>
  )
}
