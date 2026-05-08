/**
 * Chat Route Handler
 * 
 * Handles chat messages and agent processing
 */

import { Router, Request, Response } from 'express';
import { runInventoryAgent } from '../ai/agent';
import {
  createConversation,
  addMessage,
  getConversationMessages,
  getUserConversations,
  getConversation,
  updateConversationTitle,
  deleteConversation,
} from '../services/conversationService';
import { asyncHandler, errorHandler } from '../middleware/errorHandler';
import { authenticateToken, AuthRequest } from '../middleware/auth';
import { validateInput, chatMessageSchema } from '../utils/validation';
import logger from '../utils/logger';

const router = Router();

/**
 * POST /api/chat/message
 * Send a message and get AI response
 */
router.post(
  '/message',
  authenticateToken,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const { message, conversationId } = validateInput(chatMessageSchema, req.body);
    const userId = req.userId!;

    logger.info('Chat message received', { userId, conversationId });

    // Use existing conversation or create new
    let currentConversationId = conversationId;
    if (!currentConversationId) {
      const conv = await createConversation(userId);
      currentConversationId = conv.id;
    }

    // Add user message
    await addMessage(currentConversationId, 'user', message);

    // Get conversation history
    const messages = await getConversationMessages(currentConversationId, 10);
    const history = messages.map(msg => ({
      role: msg.role,
      content: msg.content,
    }));

    // Run agent
    const agentState = await runInventoryAgent(message, history);

    // Add assistant response
    const responseMetadata = {
      toolCalls: agentState.toolCalls.length,
      contextSize: agentState.conversationContext.length,
    };
    await addMessage(
      currentConversationId,
      'assistant',
      agentState.finalResponse,
      responseMetadata
    );

    res.json({
      status: 'success',
      conversationId: currentConversationId,
      message: {
        role: 'assistant',
        content: agentState.finalResponse,
        toolCalls: agentState.toolCalls,
      },
    });
  })
);

/**
 * GET /api/chat/conversations
 * Get user's conversations
 */
router.get(
  '/conversations',
  authenticateToken,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const userId = req.userId!;
    const conversations = await getUserConversations(userId);

    res.json({
      status: 'success',
      conversations,
    });
  })
);

/**
 * GET /api/chat/conversations/:conversationId
 * Get specific conversation with messages
 */
router.get(
  '/conversations/:conversationId',
  authenticateToken,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const { conversationId } = req.params;
    const userId = req.userId!;

    const conversation = await getConversation(conversationId);

    // Verify ownership
    if (String(conversation.userId) !== userId) {
      return res.status(403).json({
        status: 'error',
        message: 'Not authorized to access this conversation',
      });
    }

    const messages = await getConversationMessages(conversationId);

    return res.json({
      status: 'success',
      conversation,
      messages,
    });
  })
);

/**
 * PUT /api/chat/conversations/:conversationId
 * Update conversation title
 */
router.put(
  '/conversations/:conversationId',
  authenticateToken,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const { conversationId } = req.params;
    const { title } = req.body;
    const userId = req.userId!;

    const conversation = await getConversation(conversationId);

    // Verify ownership
    if (String(conversation.userId) !== userId) {
      return res.status(403).json({
        status: 'error',
        message: 'Not authorized to modify this conversation',
      });
    }

    const updated = await updateConversationTitle(conversationId, title);

    return res.json({
      status: 'success',
      conversation: updated,
    });
  })
);

/**
 * DELETE /api/chat/conversations/:conversationId
 * Delete conversation
 */
router.delete(
  '/conversations/:conversationId',
  authenticateToken,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const { conversationId } = req.params;
    const userId = req.userId!;

    const conversation = await getConversation(conversationId);

    // Verify ownership
    if (String(conversation.userId) !== userId) {
      return res.status(403).json({
        status: 'error',
        message: 'Not authorized to delete this conversation',
      });
    }

    await deleteConversation(conversationId);

    return res.json({
      status: 'success',
      message: 'Conversation deleted',
    });
  })
);

export default router;
