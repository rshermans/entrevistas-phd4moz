import { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { ArrowLeft, Upload, Bot, CheckCircle2, AlertCircle, Lightbulb, FileText, Calendar, User, Mail, MessageSquare } from 'lucide-react';
import { GoogleGenAI, Type } from '@google/genai';

interface Interview {
  id: number;
  name: string;
  email: string;
  scheduled_at: string;
  topic: string;
  status: string;
  transcript: string | null;
  gains: string | null;
  difficulties: string | null;
  suggestions: string | null;
}

export default function InterviewDetail() {
  const { id } = useParams<{ id: string }>();
  const [interview, setInterview] = useState<Interview | null>(null);
  const [loading, setLoading] = useState(true);
  const [transcriptInput, setTranscriptInput] = useState('');
  const [savingTranscript, setSavingTranscript] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const token = localStorage.getItem('adminToken');
    if (!token) {
      navigate('/login');
      return;
    }

    fetch(`/api/interviews/${id}`, {
      headers: { 'Authorization': `Bearer ${token}` }
    })
      .then((res) => {
        if (!res.ok) throw new Error('Unauthorized');
        return res.json();
      })
      .then((data) => {
        setInterview(data);
        setTranscriptInput(data.transcript || '');
        setLoading(false);
      })
      .catch((err) => {
        console.error(err);
        localStorage.removeItem('adminToken');
        navigate('/login');
      });
  }, [id, navigate]);

  const handleSaveTranscript = async () => {
    const token = localStorage.getItem('adminToken');
    setSavingTranscript(true);
    try {
      const response = await fetch(`/api/interviews/${id}`, {
        method: 'PUT',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ transcript: transcriptInput }),
      });
      if (response.ok) {
        setInterview((prev) => prev ? { ...prev, transcript: transcriptInput } : null);
        alert('Transcrição salva com sucesso!');
      } else {
        alert('Erro ao salvar transcrição.');
      }
    } catch (error) {
      console.error(error);
      alert('Erro ao salvar transcrição.');
    } finally {
      setSavingTranscript(false);
    }
  };

  const handleAnalyze = async () => {
    if (!interview || !interview.transcript) return;
    
    const token = localStorage.getItem('adminToken');
    setAnalyzing(true);
    try {
      const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY;
      if (!apiKey) {
        throw new Error('Chave de API Gemini não encontrada no ambiente.');
      }

      const ai = new GoogleGenAI({ apiKey });
      const prompt = `
        Analise a seguinte transcrição de uma entrevista com um estudante do programa PhD4Moz.
        Extraia e resuma as seguintes informações de forma clara e concisa:
        1. Ganhos referidos pelo aluno (O que o aluno sente que ganhou com o programa).
        2. Principais dificuldades atuais (Quais os desafios que o aluno está a enfrentar).
        3. Sugestões para o futuro (O que o aluno sugere para melhorar o programa ou a sua experiência).

        Transcrição:
        ${interview.transcript}
      `;

      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              gains: {
                type: Type.STRING,
                description: 'Resumo dos ganhos referidos pelo aluno.'
              },
              difficulties: {
                type: Type.STRING,
                description: 'Resumo das principais dificuldades atuais.'
              },
              suggestions: {
                type: Type.STRING,
                description: 'Resumo das sugestões para o futuro.'
              }
            },
            required: ['gains', 'difficulties', 'suggestions']
          }
        }
      });

      const resultText = response.text;
      if (!resultText) {
        throw new Error('Nenhuma resposta recebida da IA.');
      }

      const analysis = JSON.parse(resultText);

      // Save analysis to backend
      const saveResponse = await fetch(`/api/interviews/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          gains: analysis.gains,
          difficulties: analysis.difficulties,
          suggestions: analysis.suggestions,
          status: 'Analisada'
        })
      });

      if (saveResponse.ok) {
        setInterview((prev) => prev ? {
          ...prev,
          gains: analysis.gains,
          difficulties: analysis.difficulties,
          suggestions: analysis.suggestions,
          status: 'Analisada'
        } : null);
        alert('Análise concluída e salva com sucesso!');
      } else {
        throw new Error('Erro ao salvar os resultados da análise no servidor.');
      }
    } catch (error: any) {
      console.error('Erro na análise:', error);
      alert('Erro na análise: ' + (error.message || 'Erro desconhecido'));
    } finally {
      setAnalyzing(false);
    }
  };

  if (loading) return <div className="flex justify-center items-center h-64">A carregar detalhes...</div>;
  if (!interview) return <div className="flex justify-center items-center h-64 text-red-500">Entrevista não encontrada.</div>;

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="flex items-center space-x-4">
        <Link to="/admin" className="p-2 rounded-full hover:bg-stone-200 text-stone-500 transition-colors">
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-stone-900">Detalhes da Entrevista</h1>
          <div className="flex items-center text-sm text-stone-500 mt-1">
            <User className="w-4 h-4 mr-1" /> {interview.name}
            <span className="mx-2">•</span>
            <Calendar className="w-4 h-4 mr-1" /> {format(new Date(interview.scheduled_at), "dd 'de' MMMM, yyyy 'às' HH:mm", { locale: ptBR })}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Info & Transcript */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white shadow-sm rounded-2xl border border-stone-200 p-6">
            <h2 className="text-lg font-semibold text-stone-900 mb-4 flex items-center">
              <FileText className="w-5 h-5 mr-2 text-emerald-600" />
              Transcrição da Reunião
            </h2>
            <p className="text-sm text-stone-500 mb-4">
              Cole aqui a transcrição gerada pelo Teams, Fathom ou outra ferramenta.
            </p>
            <textarea
              rows={12}
              className="w-full rounded-xl border-stone-300 shadow-sm focus:border-emerald-500 focus:ring-emerald-500 sm:text-sm p-4 border font-mono text-stone-700 bg-stone-50"
              placeholder="Cole a transcrição aqui..."
              value={transcriptInput}
              onChange={(e) => setTranscriptInput(e.target.value)}
            />
            <div className="mt-4 flex justify-end space-x-3">
              <button
                onClick={handleSaveTranscript}
                disabled={savingTranscript || transcriptInput === interview.transcript}
                className="inline-flex items-center px-4 py-2 border border-stone-300 rounded-xl shadow-sm text-sm font-medium text-stone-700 bg-white hover:bg-stone-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-emerald-500 transition-colors disabled:opacity-50"
              >
                <Upload className="w-4 h-4 mr-2" />
                {savingTranscript ? 'A salvar...' : 'Salvar Transcrição'}
              </button>
              <button
                onClick={handleAnalyze}
                disabled={analyzing || !interview.transcript}
                className="inline-flex items-center px-4 py-2 border border-transparent rounded-xl shadow-sm text-sm font-medium text-white bg-emerald-600 hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-emerald-500 transition-colors disabled:opacity-50"
              >
                <Bot className="w-4 h-4 mr-2" />
                {analyzing ? 'A analisar com IA...' : 'Extrair Insights com IA'}
              </button>
            </div>
          </div>

          {interview.topic && (
            <div className="bg-amber-50 rounded-2xl border border-amber-200 p-6">
              <h3 className="text-sm font-medium text-amber-800 flex items-center mb-2">
                <MessageSquare className="w-4 h-4 mr-2" />
                Tópico de Preparação (Sugerido pelo Aluno)
              </h3>
              <p className="text-amber-900 text-sm">{interview.topic}</p>
            </div>
          )}
        </div>

        {/* Right Column: AI Insights Dashboard */}
        <div className="space-y-6">
          <div className="bg-white shadow-sm rounded-2xl border border-stone-200 overflow-hidden">
            <div className="bg-stone-50 px-6 py-4 border-b border-stone-200 flex justify-between items-center">
              <h2 className="text-lg font-semibold text-stone-900 flex items-center">
                <Bot className="w-5 h-5 mr-2 text-emerald-600" />
                Dashboard IA
              </h2>
              {interview.status === 'Analisada' && (
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-800">
                  Analisada
                </span>
              )}
            </div>
            
            <div className="p-6 space-y-6">
              {!interview.gains && !interview.difficulties && !interview.suggestions ? (
                <div className="text-center py-8 text-stone-500 text-sm">
                  <Bot className="w-12 h-12 mx-auto text-stone-300 mb-3" />
                  <p>Nenhum insight extraído ainda.</p>
                  <p className="mt-1">Salve a transcrição e clique em "Extrair Insights com IA".</p>
                </div>
              ) : (
                <>
                  <div className="space-y-2">
                    <h3 className="text-sm font-semibold text-emerald-800 flex items-center">
                      <CheckCircle2 className="w-4 h-4 mr-2 text-emerald-600" />
                      Ganhos Referidos
                    </h3>
                    <div className="bg-emerald-50 rounded-xl p-4 text-sm text-emerald-900 border border-emerald-100">
                      {interview.gains}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <h3 className="text-sm font-semibold text-red-800 flex items-center">
                      <AlertCircle className="w-4 h-4 mr-2 text-red-600" />
                      Principais Dificuldades
                    </h3>
                    <div className="bg-red-50 rounded-xl p-4 text-sm text-red-900 border border-red-100">
                      {interview.difficulties}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <h3 className="text-sm font-semibold text-blue-800 flex items-center">
                      <Lightbulb className="w-4 h-4 mr-2 text-blue-600" />
                      Sugestões para o Futuro
                    </h3>
                    <div className="bg-blue-50 rounded-xl p-4 text-sm text-blue-900 border border-blue-100">
                      {interview.suggestions}
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
          
          <div className="bg-white shadow-sm rounded-2xl border border-stone-200 p-6">
            <h3 className="text-sm font-medium text-stone-900 mb-4">Informações de Contato</h3>
            <div className="space-y-3">
              <div className="flex items-center text-sm text-stone-600">
                <User className="w-4 h-4 mr-3 text-stone-400" />
                {interview.name}
              </div>
              <div className="flex items-center text-sm text-stone-600">
                <Mail className="w-4 h-4 mr-3 text-stone-400" />
                <a href={`mailto:${interview.email}`} className="text-emerald-600 hover:underline">
                  {interview.email}
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
