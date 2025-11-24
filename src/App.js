import React, { useState, useEffect, useRef } from 'react';
import { Newspaper, Plus, X, Send, Bot, User, MessageCircle, Calendar, Eye, Search } from 'lucide-react';

const NewsSystem = () => {
  const [news, setNews] = useState([]);
  const [filteredNews, setFilteredNews] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState([]);
  const [userInput, setUserInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedNews, setSelectedNews] = useState(null);
  const [relatedNews, setRelatedNews] = useState([]);
  const [newArticle, setNewArticle] = useState({
    title: '',
    content: '',
    image: '',
    category: 'general'
  });
  const chatEndRef = useRef(null);

  const API_URL = 'http://localhost:3001/api';

  useEffect(() => {
    fetchNews();
  }, []);

  useEffect(() => {
    if (searchTerm.trim() === '') {
      setFilteredNews(news);
    } else {
      const filtered = news.filter(article =>
        article.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        article.content.toLowerCase().includes(searchTerm.toLowerCase())
      );
      setFilteredNews(filtered);
    }
  }, [searchTerm, news]);

  const scrollToBottom = () => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [chatMessages]);

  const fetchNews = async () => {
    try {
      const response = await fetch(`${API_URL}/news`);
      const data = await response.json();
      console.log('✅ Noticias cargadas:', data.length);
      setNews(data);
      setFilteredNews(data);
    } catch (error) {
      console.error('❌ Error cargando noticias:', error);
      
      const demoNews = [
        {
          id: 1,
          title: 'Avances en Inteligencia Artificial',
          content: 'Nuevos desarrollos en IA están transformando la industria tecnológica con aplicaciones innovadoras en diversos sectores.',
          image: 'https://images.unsplash.com/photo-1677442136019-21780ecad995?w=400',
          category: 'tecnología',
          date: '2025-11-20',
          views: 1245
        },
        {
          id: 2,
          title: 'Robótica Industrial en Crecimiento',
          content: 'La automatización robótica está revolucionando los procesos de manufactura en empresas de todo el mundo.',
          image: 'https://images.unsplash.com/photo-1485827404703-89b55fcc595e?w=400',
          category: 'robótica',
          date: '2025-11-19',
          views: 892
        },
        {
          id: 3,
          title: 'Desarrollo Web Moderno',
          content: 'Las últimas tendencias en desarrollo web incluyen frameworks como React, Vue y Angular para crear experiencias únicas.',
          image: 'https://images.unsplash.com/photo-1498050108023-c5249f4df085?w=400',
          category: 'desarrollo',
          date: '2025-11-18',
          views: 2103
        }
      ];
      setNews(demoNews);
      setFilteredNews(demoNews);
    }
  };

  const handleCreateNews = async () => {
    if (!newArticle.title || !newArticle.content) {
      alert('Por favor completa el título y contenido');
      return;
    }

    try {
      const response = await fetch(`${API_URL}/news`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...newArticle,
          date: new Date().toISOString().split('T')[0],
          views: 0
        })
      });
      
      if (response.ok) {
        console.log('✅ Noticia creada exitosamente');
        
        
        await fetchNews();
        
        
        setShowModal(false);
        setNewArticle({ title: '', content: '', image: '', category: 'general' });
        
        alert('¡Noticia publicada exitosamente!');
      } else {
        const error = await response.json();
        alert('Error al crear la noticia: ' + error.error);
      }
    } catch (error) {
      console.error('❌ Error al crear noticia:', error);
      alert('Error al crear la noticia. Asegúrate de que el backend esté corriendo en el puerto 3001.');
    }
  };

  const handleSendMessage = async () => {
    if (!userInput.trim()) return;

    const userMessage = { role: 'user', text: userInput };
    setChatMessages(prev => [...prev, userMessage]);
    const currentInput = userInput;
    setUserInput('');
    setIsTyping(true);
    setRelatedNews([]);

    try {
      const response = await fetch(`${API_URL}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          message: currentInput,
          conversationHistory: chatMessages
        })
      });

      if (!response.ok) {
        throw new Error('Error en la respuesta del servidor');
      }

      const data = await response.json();
      
      // Agregar respuesta del asistente
      const aiMessage = { 
        role: 'assistant', 
        text: data.response || data.fallbackResponse || 'Lo siento, no pude procesar tu mensaje.'
      };
      setChatMessages(prev => [...prev, aiMessage]);
      
      // Si hay noticias relacionadas, mostrarlas
      if (data.relatedNews && data.relatedNews.length > 0) {
        setRelatedNews(data.relatedNews);
      }
      
      console.log('✅ Respuesta del chat IA recibida');
      setIsTyping(false);
      
    } catch (error) {
      console.error('❌ Error en chat:', error);
      setIsTyping(false);
      
      // Mensaje de fallback más informativo
      const errorMessage = {
        role: 'assistant',
        text: '⚠️ No pude conectarme con el asistente IA. Asegúrate de que:\n\n1. El backend esté corriendo en el puerto 3001\n2. Ollama esté activo (ollama serve)\n3. Tengas un modelo descargado (gemma2:2b o llama2)'
      };
      setChatMessages(prev => [...prev, errorMessage]);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleNewsClick = (newsId) => {
    const article = news.find(n => n.id === newsId);
    if (article) {
      setSelectedNews(article);
      setChatOpen(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50">
      <header className="bg-white shadow-md border-b border-blue-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl flex items-center justify-center shadow-lg">
                <Newspaper className="text-white" size={28} />
              </div>
              <div>
                <h1 className="text-3xl font-bold text-gray-900">Portal de Noticias</h1>
                <p className="text-sm text-gray-600">Mantente informado con las últimas novedades</p>
              </div>
            </div>
            <button
              onClick={() => setShowModal(true)}
              className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-blue-500 to-indigo-600 text-white rounded-xl font-semibold hover:shadow-xl transition-all transform hover:scale-105"
            >
              <Plus size={20} />
              Nueva Noticia
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="relative">
          <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
          <input
            type="text"
            placeholder="Buscar noticias..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-12 pr-4 py-4 bg-white border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-sm"
          />
        </div>
      </div>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-20">
        <div className="mb-6">
          <h2 className="text-2xl font-bold text-gray-900">
            {searchTerm ? `Resultados de búsqueda (${filteredNews.length})` : 'Últimas Noticias'}
          </h2>
        </div>

        {filteredNews.length === 0 ? (
          <div className="text-center py-20">
            <Newspaper size={64} className="mx-auto text-gray-300 mb-4" />
            <p className="text-gray-500 text-lg">No se encontraron noticias</p>
            <button 
              onClick={() => setShowModal(true)}
              className="mt-4 px-6 py-3 bg-gradient-to-r from-blue-500 to-indigo-600 text-white rounded-xl font-semibold hover:shadow-xl transition-all"
            >
              Crear primera noticia
            </button>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
            {filteredNews.map((article) => (
              <article
                key={article.id}
                className="bg-white rounded-2xl shadow-lg overflow-hidden hover:shadow-2xl transition-all transform hover:-translate-y-2 cursor-pointer"
                onClick={() => setSelectedNews(article)}
              >
                <div className="relative h-48 overflow-hidden">
                  <img
                    src={article.image || 'https://images.unsplash.com/photo-1504711434969-e33886168f5c?w=400'}
                    alt={article.title}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute top-3 right-3 px-3 py-1 bg-blue-500 text-white text-xs font-semibold rounded-full">
                    {article.category}
                  </div>
                </div>
                <div className="p-6">
                  <h3 className="text-xl font-bold text-gray-900 mb-3 line-clamp-2">
                    {article.title}
                  </h3>
                  <p className="text-gray-600 mb-4 line-clamp-3">
                    {article.content}
                  </p>
                  <div className="flex items-center justify-between text-sm text-gray-500">
                    <div className="flex items-center gap-1">
                      <Calendar size={16} />
                      <span>{article.date}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Eye size={16} />
                      <span>{article.views} vistas</span>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </main>

      {/* Modal crear noticia */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-gradient-to-r from-blue-500 to-indigo-600 px-6 py-4 flex items-center justify-between">
              <h2 className="text-2xl font-bold text-white">Crear Nueva Noticia</h2>
              <button
                onClick={() => setShowModal(false)}
                className="text-white hover:bg-white/20 p-2 rounded-lg transition-all"
              >
                <X size={24} />
              </button>
            </div>
            <div className="p-6 space-y-6">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Título</label>
                <input
                  type="text"
                  value={newArticle.title}
                  onChange={(e) => setNewArticle({ ...newArticle, title: e.target.value })}
                  className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Título de la noticia"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Categoría</label>
                <select
                  value={newArticle.category}
                  onChange={(e) => setNewArticle({ ...newArticle, category: e.target.value })}
                  className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="general">General</option>
                  <option value="tecnología">Tecnología</option>
                  <option value="ciencia">Ciencia</option>
                  <option value="robótica">Robótica</option>
                  <option value="desarrollo">Desarrollo</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">URL de Imagen</label>
                <input
                  type="url"
                  value={newArticle.image}
                  onChange={(e) => setNewArticle({ ...newArticle, image: e.target.value })}
                  className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="https://ejemplo.com/imagen.jpg"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Contenido</label>
                <textarea
                  rows={6}
                  value={newArticle.content}
                  onChange={(e) => setNewArticle({ ...newArticle, content: e.target.value })}
                  className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                  placeholder="Escribe el contenido de la noticia..."
                />
              </div>
              <div className="flex gap-4">
                <button
                  onClick={() => setShowModal(false)}
                  className="flex-1 px-6 py-3 bg-gray-200 text-gray-700 rounded-xl font-semibold hover:bg-gray-300 transition-all"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleCreateNews}
                  className="flex-1 px-6 py-3 bg-gradient-to-r from-blue-500 to-indigo-600 text-white rounded-xl font-semibold hover:shadow-xl transition-all"
                >
                  Publicar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal ver noticia */}
      {selectedNews && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={() => setSelectedNews(null)}>
          <div className="bg-white rounded-2xl shadow-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="relative h-64 overflow-hidden">
              <img
                src={selectedNews.image || 'https://images.unsplash.com/photo-1504711434969-e33886168f5c?w=800'}
                alt={selectedNews.title}
                className="w-full h-full object-cover"
              />
              <button
                onClick={() => setSelectedNews(null)}
                className="absolute top-4 right-4 bg-white/90 hover:bg-white p-2 rounded-full transition-all"
              >
                <X size={24} />
              </button>
              <div className="absolute bottom-4 left-4 px-4 py-2 bg-blue-500 text-white text-sm font-semibold rounded-full">
                {selectedNews.category}
              </div>
            </div>
            <div className="p-8">
              <h2 className="text-3xl font-bold text-gray-900 mb-4">{selectedNews.title}</h2>
              <div className="flex items-center gap-6 text-sm text-gray-500 mb-6 pb-6 border-b">
                <div className="flex items-center gap-2">
                  <Calendar size={18} />
                  <span>{selectedNews.date}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Eye size={18} />
                  <span>{selectedNews.views} vistas</span>
                </div>
              </div>
              <p className="text-gray-700 text-lg leading-relaxed whitespace-pre-line">
                {selectedNews.content}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Botón flotante chat */}
      <button
        onClick={() => setChatOpen(!chatOpen)}
        className="fixed bottom-8 right-8 w-16 h-16 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-full shadow-2xl flex items-center justify-center hover:scale-110 transition-all z-50 group"
      >
        {chatOpen ? (
          <X className="text-white" size={32} />
        ) : (
          <MessageCircle className="text-white group-hover:animate-bounce" size={32} />
        )}
      </button>

      {/* Chat IA */}
      {chatOpen && (
        <div className="fixed bottom-28 right-8 w-96 h-[550px] bg-white rounded-2xl shadow-2xl border border-blue-100 flex flex-col z-50 overflow-hidden">
          <div className="bg-gradient-to-r from-blue-500 to-indigo-600 p-5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-white/20 backdrop-blur-sm rounded-full flex items-center justify-center">
                <Bot className="text-white" size={24} />
              </div>
              <div>
                <h3 className="text-white font-bold text-lg">Asistente Virtual</h3>
                <p className="text-white/80 text-sm">IA · Ollama</p>
              </div>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-gray-50">
            {chatMessages.length === 0 && (
              <div className="text-center py-12">
                <Bot size={64} className="mx-auto mb-4 text-blue-400" />
                <p className="text-gray-900 font-medium mb-2">¡Hola! 👋</p>
                <p className="text-gray-600 text-sm px-4">
                  Soy tu asistente con IA. Pregúntame sobre las noticias del portal o temas de tecnología, ciencia y robótica.
                </p>
              </div>
            )}

            {chatMessages.map((msg, index) => (
              <div key={index} className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                {msg.role === 'assistant' && (
                  <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-full flex items-center justify-center flex-shrink-0">
                    <Bot size={18} className="text-white" />
                  </div>
                )}
                <div className={`max-w-[75%] p-4 rounded-2xl ${
                  msg.role === 'user'
                    ? 'bg-gradient-to-r from-blue-500 to-indigo-600 text-white rounded-br-none'
                    : 'bg-white text-gray-900 rounded-bl-none shadow-md'
                }`}>
                  <p className="text-sm leading-relaxed whitespace-pre-line">{msg.text}</p>
                </div>
                {msg.role === 'user' && (
                  <div className="w-8 h-8 bg-gradient-to-br from-purple-500 to-pink-600 rounded-full flex items-center justify-center flex-shrink-0">
                    <User size={18} className="text-white" />
                  </div>
                )}
              </div>
            ))}

            {/* Noticias relacionadas */}
            {relatedNews.length > 0 && (
              <div className="bg-white rounded-2xl p-4 shadow-md">
                <h4 className="text-sm font-bold text-gray-900 mb-3 flex items-center gap-2">
                  📰 Noticias relacionadas:
                </h4>
                <div className="space-y-2">
                  {relatedNews.map((article) => (
                    <div 
                      key={article.id}
                      onClick={() => handleNewsClick(article.id)}
                      className="p-3 bg-gray-50 rounded-lg cursor-pointer hover:bg-blue-50 transition-all border border-transparent hover:border-blue-200"
                    >
                      <div className="flex items-start gap-2">
                        <span className="text-xs px-2 py-1 bg-blue-500 text-white rounded-full flex-shrink-0">
                          {article.category}
                        </span>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-gray-900 line-clamp-2">
                            {article.title}
                          </p>
                          {article.formatted_date && (
                            <p className="text-xs text-gray-500 mt-1">
                              {article.formatted_date}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {isTyping && (
              <div className="flex gap-3">
                <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-full flex items-center justify-center">
                  <Bot size={18} className="text-white" />
                </div>
                <div className="bg-white p-4 rounded-2xl rounded-bl-none shadow-md">
                  <div className="flex gap-1">
                    <div className="w-2 h-2 bg-blue-400 rounded-full animate-bounce"></div>
                    <div className="w-2 h-2 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                    <div className="w-2 h-2 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: '0.4s' }}></div>
                  </div>
                </div>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          <div className="p-4 bg-white border-t border-gray-200">
            <div className="flex gap-2">
              <input
                type="text"
                value={userInput}
                onChange={(e) => setUserInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Escribe tu mensaje..."
                className="flex-1 bg-gray-100 text-gray-900 px-4 py-3 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <button
                onClick={handleSendMessage}
                disabled={isTyping || !userInput.trim()}
                className="bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700 disabled:from-gray-300 disabled:to-gray-400 text-white p-3 rounded-xl transition-all disabled:cursor-not-allowed"
              >
                <Send size={22} />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default NewsSystem;