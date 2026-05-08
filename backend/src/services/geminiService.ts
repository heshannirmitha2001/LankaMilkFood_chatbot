/**
 * Gemini AI Service
 * 
 * Handles all Gemini API calls for intent classification and response generation
 */

import axios from 'axios';
import logger from '../utils/logger';

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
const GEMINI_BASE_URL = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;

export interface GeminiRequest {
  contents: Array<{
    role: string;
    parts: Array<{ text: string }>;
  }>;
  generationConfig?: {
    temperature?: number;
    maxOutputTokens?: number;
    topP?: number;
    topK?: number;
  };
  systemInstruction?: {
    role: string;
    parts: Array<{ text: string }>;
  };
}

/**
 * Call Gemini API
 */
export async function callGemini(
  prompt: string,
  temperature: number = 0.2,
  systemPrompt?: string
): Promise<string> {
  if (!GEMINI_API_KEY) {
    throw new Error('GEMINI_API_KEY not configured');
  }

  try {
    console.log('Calling Gemini:', GEMINI_MODEL);
    
    const requestBody: GeminiRequest = {
      contents: [
        {
          role: 'user',
          parts: [{ text: prompt }],
        },
      ],
      generationConfig: {
        temperature,
        maxOutputTokens: 2048,
        topP: 0.95,
        topK: 40,
      },
    };

    if (systemPrompt) {
      requestBody.systemInstruction = {
        role: 'system',
        parts: [{ text: systemPrompt }],
      };
    }

    const response = await axios.post(
      `${GEMINI_BASE_URL}?key=${GEMINI_API_KEY}`,
      requestBody,
      {
        headers: {
          'Content-Type': 'application/json',
        },
        timeout: 60000,
      }
    );

    if (response.data.candidates && response.data.candidates.length > 0) {
      const text = response.data.candidates[0].content?.parts[0]?.text;
      if (text) {
        return text;
      }
    }

    throw new Error('No response content from Gemini');
  } catch (error: any) {
    console.error('=== GEMINI ERROR ===');
    console.error('Status:', error.response?.status);
    console.error('Status Text:', error.response?.statusText);
    console.error('Data:', JSON.stringify(error.response?.data || error.message, null, 2));
    console.error('===================');
    
    const errorDetails = error.response?.data || error.message;
    logger.error('Gemini API error:', errorDetails);
    throw new Error(`Gemini API failed: ${JSON.stringify(errorDetails)}`);
  }
}

/**
 * Call Gemini with JSON response format
 */
export async function callGeminiJSON(
  prompt: string,
  temperature: number = 0.2
): Promise<any> {
  const jsonPrompt = `${prompt}\n\nIMPORTANT: Output ONLY valid JSON, no other text.`;
  
  const response = await callGemini(jsonPrompt, temperature);
  
  // Extract JSON from response
  const jsonMatch = response.match(/\{[\s\S]*\}/);
  if (jsonMatch) {
    return JSON.parse(jsonMatch[0]);
  }
  
  // Try parsing entire response
  return JSON.parse(response);
}

/**
 * Test Gemini connection
 */
export async function testGemini(): Promise<boolean> {
  try {
    const response = await callGemini('Reply with "OK"', 0.1);
    logger.info('Gemini test response:', response);
    return response.toLowerCase().includes('ok');
  } catch (error) {
    logger.error('Gemini test failed:', error);
    return false;
  }
}