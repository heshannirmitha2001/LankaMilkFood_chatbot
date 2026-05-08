/**
 * API Service
 * 
 * Handles all communication with backend
 */

import axios, { AxiosInstance } from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';

// interface ApiResponse<T> {
//   status: 'success' | 'error';
//   data?: T;
//   message?: string;
// }

class ApiClient {
  private client: AxiosInstance;
  private token: string | null = null;

  constructor() {
    this.client = axios.create({
      baseURL: API_BASE_URL,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    // Load token from localStorage
    this.token = localStorage.getItem('authToken');

    // Add token to requests
    this.client.interceptors.request.use(config => {
      if (this.token) {
        config.headers.Authorization = `Bearer ${this.token}`;
      }
      return config;
    });

    // Handle errors
    this.client.interceptors.response.use(
      response => response,
      error => {
        if (error.response?.status === 401) {
          // Token expired or invalid
          this.logout();
        }
        return Promise.reject(error);
      }
    );
  }

  // ============================================
  // AUTH APIs
  // ============================================

  async register(email: string, password: string): Promise<any> {
    const response = await this.client.post('/auth/register', {
      email,
      password,
    });
    if (response.data.token) {
      this.setToken(response.data.token);
    }
    return response.data;
  }

  async login(email: string, password: string): Promise<any> {
    const response = await this.client.post('/auth/login', {
      email,
      password,
    });
    if (response.data.token) {
      this.setToken(response.data.token);
    }
    return response.data;
  }

  async getProfile(): Promise<any> {
    const response = await this.client.get('/auth/profile');
    return response.data;
  }

  async updateProfile(fullName: string): Promise<any> {
    const response = await this.client.put('/auth/profile', { fullName });
    return response.data;
  }

  setToken(token: string): void {
    this.token = token;
    localStorage.setItem('authToken', token);
  }

  logout(): void {
    this.token = null;
    localStorage.removeItem('authToken');
  }

  isAuthenticated(): boolean {
    return !!this.token;
  }

  // ============================================
  // CHAT APIs
  // ============================================

  async sendMessage(
    message: string,
    conversationId?: string
  ): Promise<any> {
    const response = await this.client.post('/chat/message', {
      message,
      conversationId,
    });
    return response.data;
  }

  async getConversations(): Promise<any> {
    const response = await this.client.get('/chat/conversations');
    return response.data.conversations;
  }

  async getConversation(conversationId: string): Promise<any> {
    const response = await this.client.get(
      `/chat/conversations/${conversationId}`
    );
    return response.data;
  }

  async updateConversationTitle(
    conversationId: string,
    title: string
  ): Promise<any> {
    const response = await this.client.put(
      `/chat/conversations/${conversationId}`,
      { title }
    );
    return response.data;
  }

  async deleteConversation(conversationId: string): Promise<void> {
    await this.client.delete(`/chat/conversations/${conversationId}`);
  }

  // ============================================
  // INVENTORY APIs
  // ============================================

  async getInventorySummary(): Promise<any> {
    const response = await this.client.get('/inventory/summary');
    return response.data.data;
  }

  async getLowStockItems(threshold?: number, warehouseId?: number): Promise<any> {
    const params = new URLSearchParams();
    if (threshold) params.append('threshold', threshold.toString());
    if (warehouseId) params.append('warehouseId', warehouseId.toString());

    const response = await this.client.get(
      `/inventory/low-stock?${params}`
    );
    return response.data.data;
  }

  async getExpiringProducts(days?: number, warehouseId?: number): Promise<any> {
    const params = new URLSearchParams();
    if (days) params.append('days', days.toString());
    if (warehouseId) params.append('warehouseId', warehouseId.toString());

    const response = await this.client.get(
      `/inventory/expiring?${params}`
    );
    return response.data.data;
  }

  async getWarehouses(warehouseId?: number): Promise<any> {
    const params = warehouseId ? `?warehouseId=${warehouseId}` : '';
    const response = await this.client.get(`/inventory/warehouses${params}`);
    return response.data.data;
  }

  async getProductInventory(productId: number): Promise<any> {
    const response = await this.client.get(`/inventory/products/${productId}`);
    return response.data.data;
  }

  async searchProducts(query: string): Promise<any> {
    const response = await this.client.get(`/inventory/search?q=${query}`);
    return response.data.data;
  }

  async getStockMovements(
    productId?: number,
    warehouseId?: number,
    days?: number
  ): Promise<any> {
    const params = new URLSearchParams();
    if (productId) params.append('productId', productId.toString());
    if (warehouseId) params.append('warehouseId', warehouseId.toString());
    if (days) params.append('days', days.toString());

    const response = await this.client.get(
      `/inventory/movements?${params}`
    );
    return response.data.data;
  }

  async getSuppliers(supplierId?: number): Promise<any> {
    const params = supplierId ? `?supplierId=${supplierId}` : '';
    const response = await this.client.get(`/inventory/suppliers${params}`);
    return response.data.data;
  }
}

export default new ApiClient();
