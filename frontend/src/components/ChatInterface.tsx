/**
 * Chat Interface Component
 * 
 * Main chat UI component
 */

import React, { useState, useRef, useEffect } from 'react';
import { useChat } from '../hooks/useChat';
import { useAuth } from '../context/AuthContext';
import { FiSend, FiPlus, FiLoader } from 'react-icons/fi';

export function ChatInterface() {
  const { conversationId, messages, isLoading, error, sendMessage, startNewConversation } = useChat();
  const { user } = useAuth();
  const [input, setInput] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [showSidebar] = useState(true);

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;

    const content = input;
    setInput('');
    await sendMessage(content);
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="flex h-screen bg-gray-50">
      {/* Sidebar */}
      {showSidebar && (
        <div className="w-64 bg-white border-r border-gray-200 flex flex-col">
          <div className="p-4 border-b border-gray-200">
            <button
              onClick={startNewConversation}
              className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
            >
              <FiPlus /> New Chat
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4">
            {/* Conversation list would go here */}
            <div className="text-gray-500 text-sm">No conversations yet</div>
          </div>
        </div>
      )}

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col">
        {/* Header */}
        <div className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
          <div>
            <h1 className="text-xl font-semibold text-gray-900">
              Lanka Milk Foods Inventory Assistant
            </h1>
            <p className="text-sm text-gray-600">
              {conversationId ? `Chat ${conversationId.slice(0, 8)}...` : 'New conversation'}
            </p>
          </div>
          <div className="text-sm text-gray-700">
            Welcome, {user?.fullName || user?.email}
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {messages.length === 0 ? (
            <div className="text-center text-gray-500 mt-8">
              <p className="text-lg font-semibold mb-2">Start a conversation</p>
              <p className="text-sm">
                Ask me about inventory status, low stock items, expiring products, or supply chain insights.
              </p>
              <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-3 max-w-2xl mx-auto">
                <button
                  onClick={() => setInput('Which products are low in stock?')}
                  className="p-3 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-lg text-sm transition"
                >
                  Which products are low in stock?
                </button>
                <button
                  onClick={() => setInput('Show me expiring products')}
                  className="p-3 bg-orange-50 hover:bg-orange-100 text-orange-700 rounded-lg text-sm transition"
                >
                  Show me expiring products
                </button>
                <button
                  onClick={() => setInput('Inventory status in Colombo warehouse')}
                  className="p-3 bg-green-50 hover:bg-green-100 text-green-700 rounded-lg text-sm transition"
                >
                  Colombo warehouse status
                </button>
                <button
                  onClick={() => setInput('Give me a summary of inventory risks')}
                  className="p-3 bg-red-50 hover:bg-red-100 text-red-700 rounded-lg text-sm transition"
                >
                  Inventory risks summary
                </button>
              </div>
            </div>
          ) : (
            messages.map((msg, idx) => (
              <div
                key={idx}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-2xl px-4 py-3 rounded-lg ${
                    msg.role === 'user'
                      ? 'bg-blue-600 text-white'
                      : 'bg-gray-200 text-gray-900'
                  }`}
                >
                  <p className="whitespace-pre-wrap">{msg.content}</p>
                  {msg.toolCalls && msg.toolCalls.length > 0 && (
                    <div className="mt-2 text-xs opacity-75">
                      Used {msg.toolCalls.length} tool(s)
                    </div>
                  )}
                </div>
              </div>
            ))
          )}

          {isLoading && (
            <div className="flex justify-start">
              <div className="bg-gray-200 text-gray-900 px-4 py-3 rounded-lg flex items-center gap-2">
                <FiLoader className="animate-spin" />
                <span>Thinking...</span>
              </div>
            </div>
          )}

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">
              {error}
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Input Area */}
        <div className="bg-white border-t border-gray-200 px-6 py-4">
          <div className="flex gap-3">
            <textarea
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyPress={handleKeyPress}
              placeholder="Ask about inventory, stock levels, expiring products..."
              className="flex-1 px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
              rows={2}
            />
            <button
              onClick={handleSend}
              disabled={isLoading || !input.trim()}
              className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-400 transition flex items-center gap-2"
            >
              {isLoading ? <FiLoader className="animate-spin" /> : <FiSend />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default ChatInterface;
