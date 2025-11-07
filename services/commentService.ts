import { Comment } from '../types';

const COMMENTS_STORAGE_KEY = 'deac_comments';

const loadComments = (): Comment[] => {
  try {
    const data = localStorage.getItem(COMMENTS_STORAGE_KEY);
    return data ? JSON.parse(data) : [];
  } catch (error) {
    console.error('Failed to load comments from localStorage:', error);
    return [];
  }
};

const saveComments = (comments: Comment[]): void => {
  try {
    localStorage.setItem(COMMENTS_STORAGE_KEY, JSON.stringify(comments));
  } catch (error) {
    console.error('Failed to save comments to localStorage:', error);
  }
};

export const getCommentsForApplication = async (applicationId: string): Promise<Comment[]> => {
  return new Promise((resolve) => {
    setTimeout(() => {
      const allComments = loadComments();
      // Sort by timestamp, newest first
      resolve(allComments.filter(c => c.applicationId === applicationId).sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()));
    }, 50);
  });
};

export const addComment = async (newComment: Omit<Comment, 'id' | 'timestamp'> & {id?: string, timestamp?: string}): Promise<Comment> => {
  return new Promise((resolve) => {
    setTimeout(() => {
      const allComments = loadComments();
      const commentWithId: Comment = {
        id: crypto.randomUUID(),
        timestamp: new Date().toISOString(),
        ...newComment,
      };
      allComments.push(commentWithId);
      saveComments(allComments);
      resolve(commentWithId);
    }, 100);
  });
};
