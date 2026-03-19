import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar, Clock, User, Mail, MessageSquare, AlertCircle } from 'lucide-react';

export default function Schedule() {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    date: '',
    time: '',
    topic: '',
  });
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [windowSettings, setWindowSettings] = useState({ window_start: '', window_end: '', meet_link: '' });

  useEffect(() => {
    fetch('/api/settings/window')
      .then((res) => res.json())
      .then((data) => {
        setWindowSettings({
          window_start: data.window_start || '',
          window_end: data.window_end || '',
          meet_link: data.meet_link || ''
        });
      })
      .catch((err) => console.error('Error fetching settings:', err));
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const scheduled_at = `${formData.date}T${formData.time}`;
      const response = await fetch('/api/interviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: formData.name,
          email: formData.email,
          scheduled_at,
          topic: formData.topic,
        }),
      });

      if (response.ok) {
        setSuccess(true);
      } else {
        alert('Erro ao agendar entrevista.');
      }
    } catch (error) {
      console.error(error);
      alert('Erro ao agendar entrevista.');
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="max-w-2xl mx-auto bg-white rounded-2xl shadow-sm border border-stone-200 overflow-hidden text-center py-16 px-6">
        <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-6">
          <Calendar className="w-8 h-8" />
        </div>
        <h2 className="text-2xl font-bold text-stone-900 mb-2">Entrevista Agendada!</h2>
        <p className="text-stone-600 mb-6">
          Obrigado, {formData.name}. A sua entrevista foi agendada com sucesso.
          Enviámos um email de confirmação para {formData.email}.
        </p>
        
        {windowSettings.meet_link && (
          <div className="bg-stone-50 border border-stone-200 rounded-xl p-4 mb-8 text-left">
            <h3 className="text-sm font-semibold text-stone-900 mb-2">Link da Reunião (Google Meet)</h3>
            <a 
              href={windowSettings.meet_link} 
              target="_blank" 
              rel="noopener noreferrer"
              className="text-emerald-600 hover:text-emerald-700 font-medium break-all"
            >
              {windowSettings.meet_link}
            </a>
            <p className="text-xs text-stone-500 mt-2">Guarde este link para aceder à entrevista no dia e hora marcados.</p>
          </div>
        )}

        <button
          onClick={() => {
            setSuccess(false);
            setFormData({ name: '', email: '', date: '', time: '', topic: '' });
          }}
          className="inline-flex justify-center py-3 px-6 border border-transparent rounded-xl shadow-sm text-sm font-medium text-emerald-700 bg-emerald-100 hover:bg-emerald-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-emerald-500 transition-colors"
        >
          Agendar Nova Entrevista
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto bg-white rounded-2xl shadow-sm border border-stone-200 overflow-hidden">
      <div className="bg-emerald-700 px-6 py-8 text-white">
        <h1 className="text-3xl font-bold tracking-tight mb-2">Agendar Entrevista</h1>
        <p className="text-emerald-100 mb-4">Programa PhD4Moz - Acompanhamento de Estudantes CORE</p>
        <div className="bg-emerald-800/50 rounded-xl p-4 text-sm text-emerald-50 leading-relaxed border border-emerald-600/50">
          Bem-vindo! Utilize este formulário para agendar a sua entrevista de acompanhamento. 
          Esta conversa tem como objetivo entender os seus ganhos, as dificuldades que está a enfrentar e recolher sugestões para melhorar o programa PhD4Moz. 
          Escolha a data e hora que lhe for mais conveniente.
        </div>
      </div>
      
      <form onSubmit={handleSubmit} className="p-6 space-y-6">
        {windowSettings.window_start && windowSettings.window_end && (
          <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 flex items-start">
            <AlertCircle className="w-5 h-5 text-blue-600 mt-0.5 mr-3 flex-shrink-0" />
            <div>
              <h3 className="text-sm font-medium text-blue-900">Período de Entrevistas</h3>
              <p className="text-sm text-blue-700 mt-1">
                Por favor, selecione uma data entre <strong>{new Date(windowSettings.window_start).toLocaleDateString('pt-PT')}</strong> e <strong>{new Date(windowSettings.window_end).toLocaleDateString('pt-PT')}</strong>.
              </p>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
          <div className="space-y-2">
            <label className="block text-sm font-medium text-stone-700 flex items-center">
              <User className="w-4 h-4 mr-2 text-stone-400" />
              Nome Completo
            </label>
            <input
              type="text"
              required
              className="mt-1 block w-full rounded-xl border-stone-300 shadow-sm focus:border-emerald-500 focus:ring-emerald-500 sm:text-sm px-4 py-3 border"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="Ex: João Silva"
            />
          </div>
          
          <div className="space-y-2">
            <label className="block text-sm font-medium text-stone-700 flex items-center">
              <Mail className="w-4 h-4 mr-2 text-stone-400" />
              Email
            </label>
            <input
              type="email"
              required
              className="mt-1 block w-full rounded-xl border-stone-300 shadow-sm focus:border-emerald-500 focus:ring-emerald-500 sm:text-sm px-4 py-3 border"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              placeholder="joao.silva@exemplo.com"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
          <div className="space-y-2">
            <label className="block text-sm font-medium text-stone-700 flex items-center">
              <Calendar className="w-4 h-4 mr-2 text-stone-400" />
              Data Desejada
            </label>
            <input
              type="date"
              required
              min={windowSettings.window_start || undefined}
              max={windowSettings.window_end || undefined}
              className="mt-1 block w-full rounded-xl border-stone-300 shadow-sm focus:border-emerald-500 focus:ring-emerald-500 sm:text-sm px-4 py-3 border"
              value={formData.date}
              onChange={(e) => setFormData({ ...formData, date: e.target.value })}
            />
          </div>
          
          <div className="space-y-2">
            <label className="block text-sm font-medium text-stone-700 flex items-center">
              <Clock className="w-4 h-4 mr-2 text-stone-400" />
              Hora
            </label>
            <input
              type="time"
              required
              className="mt-1 block w-full rounded-xl border-stone-300 shadow-sm focus:border-emerald-500 focus:ring-emerald-500 sm:text-sm px-4 py-3 border"
              value={formData.time}
              onChange={(e) => setFormData({ ...formData, time: e.target.value })}
            />
          </div>
        </div>

        <div className="space-y-2">
          <label className="block text-sm font-medium text-stone-700 flex items-center">
            <MessageSquare className="w-4 h-4 mr-2 text-stone-400" />
            Há algum tópico específico sobre a sua experiência no PhD4Moz que gostasse de destacar na nossa conversa? (Opcional)
          </label>
          <textarea
            rows={4}
            className="mt-1 block w-full rounded-xl border-stone-300 shadow-sm focus:border-emerald-500 focus:ring-emerald-500 sm:text-sm px-4 py-3 border"
            value={formData.topic}
            onChange={(e) => setFormData({ ...formData, topic: e.target.value })}
            placeholder="Escreva aqui os tópicos que gostaria de abordar..."
          />
        </div>

        <div className="pt-4">
          <button
            type="submit"
            disabled={loading}
            className="w-full flex justify-center py-3 px-4 border border-transparent rounded-xl shadow-sm text-sm font-medium text-white bg-emerald-600 hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-emerald-500 transition-colors disabled:opacity-50"
          >
            {loading ? 'A agendar...' : 'Confirmar Agendamento'}
          </button>
        </div>
      </form>
    </div>
  );
}
