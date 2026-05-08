import axios from 'axios';

const OLLAMA_BASE_URL = 'http://localhost:11434';

async function testOllama() {
  console.log('Testing Ollama connection...');
  
  try {
    // Test 1: Check if Ollama is running
    console.log('\n1. Checking Ollama status...');
    const statusRes = await axios.get(`${OLLAMA_BASE_URL}/api/tags`).catch(() => null);
    if (statusRes) {
      console.log('✅ Ollama is running');
      console.log('Available models:', statusRes.data.models?.map((m: any) => m.name));
    } else {
      console.log('❌ Ollama not responding');
    }

    // Test 2: Try generate
    console.log('\n2. Testing generate API...');
    const genRes = await axios.post(`${OLLAMA_BASE_URL}/api/generate`, {
      model: 'phi3',
      prompt: 'Hello',
      stream: false,
    }, { timeout: 30000 });
    console.log('✅ Generate works:', genRes.data.response?.substring(0, 50));

    // Test 3: Try embeddings
    console.log('\n3. Testing embeddings API (60s timeout)...');
    const embRes = await axios.post(`${OLLAMA_BASE_URL}/api/embeddings`, {
      model: 'nomic-embed-text',
      prompt: 'test',
    }, { timeout: 60000 });
    console.log('✅ Embeddings work, dimension:', embRes.data.embedding?.length);

  } catch (error: any) {
    console.error('\n❌ Error:', error.message);
    if (error.code === 'ECONNREFUSED') {
      console.log('Ollama is not running. Start it with: ollama serve');
    }
  }
}

testOllama();