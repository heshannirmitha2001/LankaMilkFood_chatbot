/**
 * Chat Hook
 * 
 * Custom hook for chat management
 */

import { useState, useCallback } from 'react';
import apiClient from '../services/api';

interface Message {
  id?: string;
  role: 'user' | 'assistant';
  content: string;
  toolCalls?: any[];
  createdAt?: string;
}

interface ChatState {
  conversationId: string | null;
  messages: Message[];
  isLoading: boolean;
  error: string | null;
}

export function useChat() {
  const [state, setState] = useState<ChatState>({
    conversationId: null,
    messages: [],
    isLoading: false,
    error: null,
  });

  const sendMessage = useCallback(async (content: string) => {
    setState(prev => ({ ...prev, isLoading: true, error: null }));

    try {
      // Add user message
      setState(prev => ({
        ...prev,
        messages: [...prev.messages, { role: 'user', content }],
      }));

      // Send to API
      const response = await apiClient.sendMessage(
        content,
        state.conversationId || undefined
      );

      // Update conversation ID if new
      if (!state.conversationId) {
        setState(prev => ({
          ...prev,
          conversationId: response.conversationId,
        }));
      }

      // Add assistant response
      setState(prev => ({
        ...prev,
        messages: [
          ...prev.messages,
          {
            role: 'assistant',
            content: response.message.content,
            toolCalls: response.message.toolCalls,
          },
        ],
      }));
    } catch (error: any) {
      setState(prev => ({
        ...prev,
        error: error.response?.data?.message || 'Failed to send message',
      }));
    } finally {
      setState(prev => ({ ...prev, isLoading: false }));
    }
  }, [state.conversationId]);

  const loadConversation = useCallback(async (conversationId: string) => {
    setState(prev => ({ ...prev, isLoading: true, error: null }));

    try {
      const response = await apiClient.getConversation(conversationId);
      setState({
        conversationId: response.conversation.id,
        messages: response.messages,
        isLoading: false,
        error: null,
      });
    } catch (error: any) {
      setState(prev => ({
        ...prev,
        isLoading: false,
        error: error.response?.data?.message || 'Failed to load conversation',
      }));
    }
  }, []);

  const startNewConversation = useCallback(() => {
    setState({
      conversationId: null,
      messages: [],
      isLoading: false,
      error: null,
    });
  }, []);

  return {
    ...state,
    sendMessage,
    loadConversation,
    startNewConversation,
  };
}
