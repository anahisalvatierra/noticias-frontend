const express = require('express');
const cors = require('cors');
const mysql = require('mysql2/promise');
const axios = require('axios');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

// Configuración de la base de datos
const dbConfig = {
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME || 'news_system',
  port: process.env.DB_PORT || 3306,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
};

// Configuración de Ollama
const OLLAMA_URL = process.env.OLLAMA_URL || 'http://localhost:11434';
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || 'gemma2:2b'; // Cambiar a 'llama2' cuando esté listo

// Crear pool de conexiones
const pool = mysql.createPool(dbConfig);

// Verificar conexión a la base de datos
async function checkDatabaseConnection() {
  try {
    const connection = await pool.getConnection();
    console.log('✅ Conectado a MySQL exitosamente');
    connection.release();
  } catch (error) {
    console.error('❌ Error conectando a MySQL:', error.message);
    process.exit(1);
  }
}

// ========================================
// RUTAS DE NOTICIAS
// ========================================

// Obtener todas las noticias
app.get('/api/news', async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT * FROM news ORDER BY date DESC, created_at DESC'
    );
    console.log(`📰 ${rows.length} noticias obtenidas`);
    res.json(rows);
  } catch (error) {
    console.error('❌ Error obteniendo noticias:', error);
    res.status(500).json({ error: 'Error al obtener noticias' });
  }
});

// Obtener una noticia por ID
app.get('/api/news/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    // Incrementar vistas
    await pool.query('UPDATE news SET views = views + 1 WHERE id = ?', [id]);
    
    // Obtener la noticia
    const [rows] = await pool.query('SELECT * FROM news WHERE id = ?', [id]);
    
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Noticia no encontrada' });
    }
    
    console.log(`📖 Noticia ${id} vista`);
    res.json(rows[0]);
  } catch (error) {
    console.error('❌ Error obteniendo noticia:', error);
    res.status(500).json({ error: 'Error al obtener noticia' });
  }
});

// Crear una nueva noticia
app.post('/api/news', async (req, res) => {
  try {
    const { title, content, image, category, date } = req.body;
    
    // Validaciones
    if (!title || !content) {
      return res.status(400).json({ error: 'Título y contenido son requeridos' });
    }
    
    const newsDate = date || new Date().toISOString().split('T')[0];
    
    const [result] = await pool.query(
      'INSERT INTO news (title, content, image, category, date, views) VALUES (?, ?, ?, ?, ?, 0)',
      [title, content, image || null, category || 'general', newsDate]
    );
    
    console.log(`✅ Nueva noticia creada con ID: ${result.insertId}`);
    
    res.status(201).json({
      id: result.insertId,
      title,
      content,
      image,
      category: category || 'general',
      date: newsDate,
      views: 0,
      message: 'Noticia creada exitosamente'
    });
  } catch (error) {
    console.error('❌ Error creando noticia:', error);
    res.status(500).json({ error: 'Error al crear noticia' });
  }
});

// Actualizar una noticia
app.put('/api/news/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { title, content, image, category } = req.body;
    
    const [result] = await pool.query(
      'UPDATE news SET title = ?, content = ?, image = ?, category = ? WHERE id = ?',
      [title, content, image, category, id]
    );
    
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Noticia no encontrada' });
    }
    
    console.log(`✏️ Noticia ${id} actualizada`);
    res.json({ message: 'Noticia actualizada exitosamente' });
  } catch (error) {
    console.error('❌ Error actualizando noticia:', error);
    res.status(500).json({ error: 'Error al actualizar noticia' });
  }
});

// Eliminar una noticia
app.delete('/api/news/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const [result] = await pool.query('DELETE FROM news WHERE id = ?', [id]);
    
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Noticia no encontrada' });
    }
    
    console.log(`🗑️ Noticia ${id} eliminada`);
    res.json({ message: 'Noticia eliminada exitosamente' });
  } catch (error) {
    console.error('❌ Error eliminando noticia:', error);
    res.status(500).json({ error: 'Error al eliminar noticia' });
  }
});

// Buscar noticias
app.get('/api/news/search/:query', async (req, res) => {
  try {
    const { query } = req.params;
    
    const [rows] = await pool.query(
      'SELECT * FROM news WHERE title LIKE ? OR content LIKE ? ORDER BY date DESC',
      [`%${query}%`, `%${query}%`]
    );
    
    console.log(`🔍 ${rows.length} resultados para: ${query}`);
    res.json(rows);
  } catch (error) {
    console.error('❌ Error buscando noticias:', error);
    res.status(500).json({ error: 'Error al buscar noticias' });
  }
});

// ========================================
// CHAT IA CON OLLAMA - VERSIÓN MEJORADA
// ========================================

// Endpoint de chat principal con contexto de noticias
app.post('/api/chat', async (req, res) => {
  try {
    const { message, conversationHistory = [] } = req.body;
    
    if (!message || !message.trim()) {
      return res.status(400).json({ error: 'Mensaje vacío' });
    }
    
    console.log('💬 Mensaje recibido:', message);
    
    // Buscar noticias relacionadas en la base de datos
    let relatedNews = [];
    try {
      const [newsResults] = await pool.query(
        'SELECT id, title, category, DATE_FORMAT(date, "%d/%m/%Y") as formatted_date FROM news WHERE title LIKE ? OR content LIKE ? ORDER BY date DESC LIMIT 3',
        [`%${message}%`, `%${message}%`]
      );
      relatedNews = newsResults;
    } catch (dbError) {
      console.log('⚠️ No se pudieron buscar noticias relacionadas');
    }
    
    // Construir contexto de conversación
    const conversationContext = conversationHistory
      .slice(-5) // Solo últimos 5 mensajes para no sobrecargar
      .map(msg => `${msg.role === 'user' ? 'Usuario' : 'Asistente'}: ${msg.content}`)
      .join('\n');
    
    // Contexto de noticias relacionadas
    const newsContext = relatedNews.length > 0 
      ? `\n\nNoticias relacionadas en el portal:\n${relatedNews.map(n => 
          `- ${n.title} (${n.category}, ${n.formatted_date})`
        ).join('\n')}`
      : '';
    
    // Prompt del sistema optimizado para tu portal
    const systemPrompt = `Eres un asistente virtual especializado del Portal de Noticias. 
Tu trabajo es ayudar a los usuarios con información sobre ciencia, tecnología y robótica.

INSTRUCCIONES IMPORTANTES:
- Responde SIEMPRE en español
- Sé conciso y directo (máximo 3-4 oraciones)
- Si hay noticias relacionadas, menciónalas
- Si no conoces algo específico del portal, sugiere buscar en las noticias
- Sé amable y profesional
- No inventes información

CAPACIDADES:
- Buscar y recomendar noticias del portal
- Responder preguntas sobre tecnología, ciencia y robótica
- Ayudar a navegar el portal
- Explicar conceptos técnicos de forma simple`;

    // Construir el prompt completo
    const fullPrompt = `${systemPrompt}
${conversationContext ? '\n\nConversación previa:\n' + conversationContext : ''}
${newsContext}

Usuario: ${message}
Asistente:`;

    // Llamada a Ollama
    const response = await axios.post(`${OLLAMA_URL}/api/generate`, {
      model: OLLAMA_MODEL,
      prompt: fullPrompt,
      stream: false,
      options: {
        temperature: 0.7,
        top_p: 0.9,
        top_k: 40,
        num_predict: 250, // Limitar longitud de respuesta
        stop: ['\nUsuario:', '\n\n\n'] // Detener en ciertos patrones
      }
    }, {
      timeout: 60000
    });
    
    let aiResponse = response.data.response.trim();
    
    // Limpiar respuesta si repite el prompt
    if (aiResponse.startsWith('Asistente:')) {
      aiResponse = aiResponse.replace('Asistente:', '').trim();
    }
    
    console.log('🤖 Respuesta generada:', aiResponse.substring(0, 100) + '...');
    
    res.json({ 
      response: aiResponse,
      relatedNews: relatedNews.length > 0 ? relatedNews : null,
      model: OLLAMA_MODEL
    });
    
  } catch (error) {
    console.error('❌ Error en chat:', error.message);
    
    // Respuesta de fallback amigable
    res.status(500).json({ 
      error: 'Lo siento, tuve un problema al procesar tu mensaje',
      fallbackResponse: 'Estoy teniendo dificultades técnicas. ¿Podrías intentar de nuevo o reformular tu pregunta?',
      details: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// Endpoint de chat con streaming (respuestas en tiempo real)
app.post('/api/chat/stream', async (req, res) => {
  try {
    const { message, conversationHistory = [] } = req.body;
    
    if (!message || !message.trim()) {
      return res.status(400).json({ error: 'Mensaje vacío' });
    }
    
    console.log('💬 Mensaje streaming recibido:', message);
    
    // Buscar noticias relacionadas
    let relatedNews = [];
    try {
      const [newsResults] = await pool.query(
        'SELECT id, title, category FROM news WHERE title LIKE ? OR content LIKE ? ORDER BY date DESC LIMIT 3',
        [`%${message}%`, `%${message}%`]
      );
      relatedNews = newsResults;
    } catch (dbError) {
      console.log('⚠️ No se pudieron buscar noticias');
    }
    
    const conversationContext = conversationHistory
      .slice(-5)
      .map(msg => `${msg.role === 'user' ? 'Usuario' : 'Asistente'}: ${msg.content}`)
      .join('\n');
    
    const newsContext = relatedNews.length > 0 
      ? `\n\nNoticias relacionadas:\n${relatedNews.map(n => `- ${n.title} (${n.category})`).join('\n')}`
      : '';
    
    const systemPrompt = `Eres un asistente del Portal de Noticias especializado en ciencia, tecnología y robótica.
Responde en español, sé conciso (máximo 3-4 oraciones) y amable.`;

    const fullPrompt = `${systemPrompt}
${conversationContext ? '\nConversación:\n' + conversationContext : ''}
${newsContext}

Usuario: ${message}
Asistente:`;

    // Configurar SSE (Server-Sent Events)
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    
    // Enviar noticias relacionadas primero
    if (relatedNews.length > 0) {
      res.write(`data: ${JSON.stringify({ 
        type: 'news', 
        news: relatedNews 
      })}\n\n`);
    }

    // Streaming desde Ollama
    const streamResponse = await axios.post(`${OLLAMA_URL}/api/generate`, {
      model: OLLAMA_MODEL,
      prompt: fullPrompt,
      stream: true,
      options: {
        temperature: 0.7,
        num_predict: 250
      }
    }, {
      responseType: 'stream',
      timeout: 60000
    });

    streamResponse.data.on('data', (chunk) => {
      const lines = chunk.toString().split('\n').filter(line => line.trim());
      
      for (const line of lines) {
        try {
          const data = JSON.parse(line);
          if (data.response) {
            res.write(`data: ${JSON.stringify({ 
              type: 'text', 
              text: data.response 
            })}\n\n`);
          }
          if (data.done) {
            res.write(`data: ${JSON.stringify({ type: 'done' })}\n\n`);
            res.end();
          }
        } catch (e) {
          // Ignorar errores de parsing
        }
      }
    });

    streamResponse.data.on('error', (error) => {
      console.error('❌ Error en streaming:', error);
      res.write(`data: ${JSON.stringify({ 
        type: 'error', 
        message: 'Error en la transmisión' 
      })}\n\n`);
      res.end();
    });

  } catch (error) {
    console.error('❌ Error en streaming:', error.message);
    res.status(500).json({ error: error.message });
  }
});

// Endpoint para buscar noticias con IA (búsqueda inteligente)
app.post('/api/chat/search-news', async (req, res) => {
  try {
    const { query } = req.body;
    
    console.log('🔍 Búsqueda inteligente:', query);
    
    // Buscar en base de datos
    const [newsResults] = await pool.query(
      `SELECT id, title, content, category, image, 
              DATE_FORMAT(date, '%d/%m/%Y') as formatted_date, views 
       FROM news 
       WHERE title LIKE ? OR content LIKE ? 
       ORDER BY date DESC 
       LIMIT 5`,
      [`%${query}%`, `%${query}%`]
    );
    
    if (newsResults.length === 0) {
      return res.json({
        success: true,
        message: 'No se encontraron noticias relacionadas',
        news: []
      });
    }
    
    // Usar IA para generar un resumen de las noticias encontradas
    const newsContext = newsResults.map(n => 
      `- ${n.title} (${n.category}): ${n.content.substring(0, 150)}...`
    ).join('\n');
    
    const aiPrompt = `Basándote en estas noticias del portal:

${newsContext}

Resume brevemente (2-3 oraciones) qué información hay disponible sobre: "${query}"
No inventes información, solo resume lo que está en las noticias.`;

    const aiResponse = await axios.post(`${OLLAMA_URL}/api/generate`, {
      model: OLLAMA_MODEL,
      prompt: aiPrompt,
      stream: false,
      options: {
        temperature: 0.5,
        num_predict: 150
      }
    }, {
      timeout: 30000
    });
    
    res.json({
      success: true,
      summary: aiResponse.data.response.trim(),
      news: newsResults,
      count: newsResults.length
    });
    
  } catch (error) {
    console.error('❌ Error en búsqueda inteligente:', error);
    res.status(500).json({ 
      success: false,
      error: 'Error al buscar noticias' 
    });
  }
});

// Endpoint para obtener modelos disponibles
app.get('/api/chat/models', async (req, res) => {
  try {
    const response = await axios.get(`${OLLAMA_URL}/api/tags`);
    res.json({
      success: true,
      models: response.data.models,
      current: OLLAMA_MODEL
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'No se pudo conectar con Ollama'
    });
  }
});

// Health check de Ollama
app.get('/api/chat/health', async (req, res) => {
  try {
    await axios.get(`${OLLAMA_URL}/api/tags`, { timeout: 5000 });
    res.json({ 
      status: 'ok', 
      ollama: 'conectado',
      model: OLLAMA_MODEL 
    });
  } catch (error) {
    res.status(503).json({ 
      status: 'error', 
      ollama: 'desconectado',
      message: 'Ollama no está respondiendo. Asegúrate de que esté corriendo: ollama serve'
    });
  }
});

// ========================================
// RUTA DE PRUEBA
// ========================================

app.get('/api/test', (req, res) => {
  res.json({ 
    message: 'Backend funcionando correctamente ✅',
    database: 'MySQL conectado',
    ollama: 'Configurado',
    timestamp: new Date().toISOString()
  });
});

// ========================================
// INICIAR SERVIDOR
// ========================================

async function startServer() {
  await checkDatabaseConnection();
  
  app.listen(PORT, () => {
    console.log('===========================================');
    console.log(`🚀 Servidor corriendo en http://localhost:${PORT}`);
    console.log('📊 Base de datos: MySQL');
    console.log(`🤖 Chat IA: Ollama + ${OLLAMA_MODEL}`);
    console.log('===========================================');
    console.log('Endpoints de Noticias:');
    console.log('  GET    /api/news                    - Obtener todas las noticias');
    console.log('  GET    /api/news/:id                - Obtener una noticia');
    console.log('  POST   /api/news                    - Crear noticia');
    console.log('  PUT    /api/news/:id                - Actualizar noticia');
    console.log('  DELETE /api/news/:id                - Eliminar noticia');
    console.log('  GET    /api/news/search/:query      - Buscar noticias');
    console.log('');
    console.log('Endpoints de Chat IA:');
    console.log('  POST   /api/chat                    - Chat con IA');
    console.log('  POST   /api/chat/stream             - Chat streaming');
    console.log('  POST   /api/chat/search-news        - Búsqueda inteligente');
    console.log('  GET    /api/chat/models             - Modelos disponibles');
    console.log('  GET    /api/chat/health             - Estado de Ollama');
    console.log('===========================================');
  });
}

startServer();