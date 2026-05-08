/**
 * Conversation Management Service
 * 
 * Handles conversation history, context, and memory management
 */

import { v4 as uuidv4 } from 'uuid';
import { executeQuery, executeQuerySingle } from '../config/database';
import logger from '../utils/logger';
import { NotFoundError, DatabaseError } from '../utils/errors';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  metadata?: Record<string, any>;
  createdAt: Date;
}

interface Conversation {
  id: string;
  userId: string;
  title: string;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Create new conversation
 */
export async function createConversation(
  userId: string,
  title: string = 'New Conversation'
): Promise<Conversation> {
  try {
    const conversationId = uuidv4();
    const query = `
      INSERT INTO conversations (id, user_id, title)
      VALUES ($1, $2, $3)
      RETURNING id, user_id, title, created_at, updated_at
    `;

    const result = await executeQuerySingle(query, [
      conversationId,
      userId,
      title,
    ]);

    logger.info('Created new conversation', { conversationId, userId });
    return {
      id: result.id,
      userId: result.user_id,
      title: result.title,
      createdAt: result.created_at,
      updatedAt: result.updated_at,
    };
  } catch (error) {
    logger.error('Error creating conversation', error);
    throw new DatabaseError('Failed to create conversation');
  }
}

/**
 * Add message to conversation
 */
export async function addMessage(
  conversationId: string,
  role: 'user' | 'assistant',
  content: string,
  metadata?: Record<string, any>
): Promise<Message> {
  try {
    const messageId = uuidv4();
    const query = `
      INSERT INTO messages (id, conversation_id, role, content, metadata)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING id, role, content, metadata, created_at
    `;

    const result = await executeQuerySingle(query, [
      messageId,
      conversationId,
      role,
      content,
      JSON.stringify(metadata || {}),
    ]);

    logger.info('Added message to conversation', {
      conversationId,
      messageId,
      role,
    });

    return {
      id: result.id,
      role: result.role,
      content: result.content,
      metadata: result.metadata,
      createdAt: result.created_at,
    };
  } catch (error) {
    logger.error('Error adding message', error);
    throw new DatabaseError('Failed to add message');
  }
}

/**
 * Get conversation messages
 */
export async function getConversationMessages(
  conversationId: string,
  limit: number = 50
): Promise<Message[]> {
  try {
    const query = `
      SELECT id, role, content, metadata, created_at
      FROM messages
      WHERE conversation_id = $1
      ORDER BY created_at ASC
      LIMIT $2
    `;

    const results = await executeQuery(query, [conversationId, limit]);

    logger.info('Retrieved conversation messages', {
      conversationId,
      count: results.length,
    });

    return results.map((row: any) => ({
      id: row.id,
      role: row.role,
      content: row.content,
      metadata: row.metadata,
      createdAt: row.created_at,
    }));
  } catch (error) {
    logger.error('Error retrieving conversation messages', error);
    throw new DatabaseError('Failed to retrieve messages');
  }
}

/**
 * Get user conversations
 */
export async function getUserConversations(
  userId: string,
  limit: number = 20
): Promise<Conversation[]> {
  try {
    const query = `
      SELECT id, user_id, title, created_at, updated_at
      FROM conversations
      WHERE user_id = $1
      ORDER BY updated_at DESC
      LIMIT $2
    `;

    const results = await executeQuery(query, [userId, limit]);

    logger.info('Retrieved user conversations', {
      userId,
      count: results.length,
    });

    return results.map((row: any) => ({
      id: row.id,
      userId: row.user_id,
      title: row.title,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }));
  } catch (error) {
    logger.error('Error retrieving user conversations', error);
    throw new DatabaseError('Failed to retrieve conversations');
  }
}

/**
 * Get single conversation
 */
export async function getConversation(
  conversationId: string
): Promise<Conversation> {
  try {
    const query = `
      SELECT id, user_id, title, created_at, updated_at
      FROM conversations
      WHERE id = $1
    `;

    const result = await executeQuerySingle(query, [conversationId]);

    if (!result) {
      throw new NotFoundError(`Conversation ${conversationId} not found`);
    }

    return {
      id: result.id,
      userId: result.user_id,
      title: result.title,
      createdAt: result.created_at,
      updatedAt: result.updated_at,
    };
  } catch (error) {
    logger.error('Error retrieving conversation', error);
    throw new DatabaseError('Failed to retrieve conversation');
  }
}

/**
 * Update conversation title
 */
export async function updateConversationTitle(
  conversationId: string,
  title: string
): Promise<Conversation> {
  try {
    const query = `
      UPDATE conversations
      SET title = $1, updated_at = CURRENT_TIMESTAMP
      WHERE id = $2
      RETURNING id, user_id, title, created_at, updated_at
    `;

    const result = await executeQuerySingle(query, [title, conversationId]);

    if (!result) {
      throw new NotFoundError(`Conversation ${conversationId} not found`);
    }

    logger.info('Updated conversation title', { conversationId });

    return {
      id: result.id,
      userId: result.user_id,
      title: result.title,
      createdAt: result.created_at,
      updatedAt: result.updated_at,
    };
  } catch (error) {
    logger.error('Error updating conversation title', error);
    throw new DatabaseError('Failed to update conversation');
  }
}

/**
 * Delete conversation
 */
export async function deleteConversation(conversationId: string): Promise<void> {
  try {
    // Delete messages first
    await executeQuery(
      'DELETE FROM messages WHERE conversation_id = $1',
      [conversationId]
    );

    // Delete conversation
    const query = 'DELETE FROM conversations WHERE id = $1';
    await executeQuery(query, [conversationId]);

    logger.info('Deleted conversation', { conversationId });
  } catch (error) {
    logger.error('Error deleting conversation', error);
    throw new DatabaseError('Failed to delete conversation');
  }
}
