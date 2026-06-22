import React, { useState, useEffect } from "react";
import { 
  TrendingUp, 
  Sparkles, 
  Layers, 
  Calendar, 
  RefreshCw, 
  Download, 
  CheckCircle2, 
  ChevronRight, 
  AlertTriangle, 
  Sliders, 
  Award,
  BookOpen,
  PieChart as PieIcon,
  HelpCircle,
  Heart
} from "lucide-react";
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  Tooltip, 
  ResponsiveContainer, 
  CartesianGrid, 
  LineChart, 
  Line,
  PieChart,
  Pie,
  Cell,
  Legend
} from "recharts";
import { LotofacilDraw, StatsData, FechamentoPreset, AISuggestionResponse } from "./types";
import { calculateStats } from "./utils/stats";
import { FECHAMENTO_PRESETS, generateFechamento, analyzeGameCard } from "./utils/wheeling";

export default function App() {
  // State
  const [activeTab, setActiveTab] = useState<"dashboard" | "fechamentos" | "ia" | "historico">("dashboard");
  const [history, setHistory] = useState<LotofacilDraw[]>([]);
  const [stats, setStats] = useState<StatsData | null>(null);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [loadingAI, setLoadingAI] = useState(false);
  
  // Connection state
  const [apiStatus, setApiStatus] = useState<{
    live: boolean;
    message: string;
    fetching: boolean;
  }>({
    live: false,
    message: "Verificando conexão...",
    fetching: false
  });

  // Wheeling State
  const [selectedPreset, setSelectedPreset] = useState<string>("16_garantia_14");
  const [selectedNumbers, setSelectedNumbers] = useState<number[]>([]);
  const [generatedGames, setGeneratedGames] = useState<number[][]>([]);
  
  // AI Suggestions state
  const [aiResponse, setAiResponse] = useState<AISuggestionResponse | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  // Selected preset metadata
  const currentPreset = FECHAMENTO_PRESETS.find(p => p.id === selectedPreset) || FECHAMENTO_PRESETS[0];

  // Load history from Backend
  const fetchLotofacilHistory = async () => {
    setApiStatus(prev => ({ ...prev, fetching: true }));
    try {
      const response = await fetch("/api/lotofacil/results");
      const data = await response.json();
      
      if (data.draws && data.draws.length > 0) {
        setHistory(data.draws);
        const computed = calculateStats(data?.draws);
        setStats(computed);
        
        setApiStatus({
          live: !data.fallback,
          message: data.fallback 
            ? "Conexão Offline (Exibindo histórico local atualizado)" 
            : "Conectado ao Servidor Caixa CEF (Dados em tempo real)",
          fetching: false
        });
      } else {
        throw new Error("Resposta de dados vazia");
      }
    } catch (err) {
      console.error("Error loading draws:", err);
      setApiStatus({
        live: false,
        message: "Erro na conexão. Carregando base de dados local offline.",
        fetching: false
      });
    } finally {
      setLoadingHistory(false);
    }
  };

  useEffect(() => {
    fetchLotofacilHistory();
  }, []);

  // Request AI statistial suggestions using Gemini
  const fetchAISuggestions = async () => {
    if (history.length === 0) return;
    setLoadingAI(true);
    setAiError(null);
    try {
      const res = await fetch("/api/lotofacil/suggest-ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ drawsHistory: history })
      });
      const data = await res.json();
      if (data.success) {
        setAiResponse({
          suggestedCombinations: data.suggestedCombinations,
          analysisText: data.analysisText
        });
      } else {
        throw new Error(data.error || "IA indisponível. Verifique seu servidor ou chave de API.");
      }
    } catch (err: any) {
      console.error("AI fetch error:", err);
      setAiError(err.message || "Não foi possível processar a sugestão da IA.");
    } finally {
      setLoadingAI(false);
    }
  };

  // Helper: auto select combinations on board
  const applyNumbersToBoard = (nums: number[]) => {
    setSelectedNumbers(nums);
    setActiveTab("fechamentos");
  };

  // Ticket selection click handler
  const handleNumberClick = (num: number) => {
    if (selectedNumbers.includes(num)) {
      setSelectedNumbers(prev => prev.filter(n => n !== num));
    } else {
      if (selectedNumbers.length < currentPreset.dezenasToSelect) {
        setSelectedNumbers(prev => [...prev].concat(num).sort((a,b) => a-b));
      } else {
        // Remove first number to shift and append new
        setSelectedNumbers(prev => [...prev.slice(1)].concat(num).sort((a,b) => a-b));
      }
    }
  };

  // Generate wheeling combinations
  const handleGenerateGames = () => {
    if (selectedNumbers.length < currentPreset.dezenasToSelect) {
      alert(`Por favor, selecione exatamente ${currentPreset.dezenasToSelect} dezenas para este fechamento matemático.`);
      return;
    }
    const results = generateFechamento(selectedNumbers, selectedPreset);
    setGeneratedGames(results);
  };

  // Quick actions on Board
  const selectHotNumbers = () => {
    if (!stats) return;
    const sorted = [...stats.frequencies].sort((a, b) => b.count - a.count);
    const hotList = sorted.slice(0, currentPreset.dezenasToSelect).map(f => f.number).sort((a,b) => a-b);
    setSelectedNumbers(hotList);
  };

  const selectColdNumbers = () => {
    if (!stats) return;
    const sorted = [...stats.frequencies].sort((a, b) => a.count - b.count);
    const coldList = sorted.slice(0, currentPreset.dezenasToSelect).map(f => f.number).sort((a,b) => a-b);
    setSelectedNumbers(coldList);
  };

  const selectRandomNumbers = () => {
    const temp: number[] = [];
    while (temp.length < currentPreset.dezenasToSelect) {
      const rand = Math.floor(Math.random() * 25) + 1;
      if (!temp.includes(rand)) {
        temp.push(rand);
      }
    }
    setSelectedNumbers(temp.sort((a,b) => a-b));
  };

  const clearSelection = () => {
    setSelectedNumbers([]);
    setGeneratedGames([]);
  };

  // Safe Export to CSV in Brazilian Portuguese format (semicolon and UTF-8 BOM)
  const handleExportCSV = (gamesToExport: number[][], titlePrefix: string) => {
    if (gamesToExport.length === 0) return;
    
    // Header for CSV
    let csvContent = "\uFEFF"; // UTF-8 BOM for Excel compatibility
    csvContent += "Concurso Sugerido;Jogo;Dezenas;Soma;Ímpares;Primos;Padrão Paridade\r\n";
    
    const lastDraw = history[0];
    gamesToExport.forEach((game, index) => {
      const analysis = analyzeGameCard(game, lastDraw?.dezenas);
      csvContent += `${lastDraw ? lastDraw.concurso + 1 : "Próximo"};`;
      csvContent += `Jogo ${index + 1};`;
      csvContent += `"${game.map(n => n.toString().padStart(2, '0')).join(' ')}";`;
      csvContent += `${analysis.sum};`;
      csvContent += `${analysis.odds};`;
      csvContent += `${analysis.primes};`;
      csvContent += `"${analysis.odds} Ímpares / ${analysis.evens} Pares"\r\n`;
    });
    
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `${titlePrefix}_concurso_${lastDraw ? lastDraw.concurso + 1 : "novo"}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Subcomponents helper
  const isPrime = (num: number) => [2, 3, 5, 7, 11, 13, 17, 19, 23].includes(num);

  const lastDraw = history[0];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-200 flex flex-col font-sans" id="applet_container">
      {/* Top Professional Header Layer */}
      <header className="border-b border-slate-800/80 bg-slate-950/60 backdrop-blur-md sticky top-0 z-50 px-4 py-4" id="main_header">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-indigo-600 rounded-lg flex items-center justify-center shadow-lg shadow-indigo-500/20" id="logo_box">
              <Award className="w-5 h-5 text-white stroke-[2.5]" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-white font-display flex items-center gap-2 uppercase">
                LOTOPRO <span className="text-indigo-400 font-mono text-xs px-1.5 py-0.5 rounded-md bg-indigo-950/40 border border-indigo-500/30">v2.4</span>
              </h1>
              <p className="text-[10px] text-slate-500 uppercase tracking-widest font-bold">Sistema de Análise Estatística & IA</p>
            </div>
          </div>

          {/* Header Action Controls */}
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-3 justify-center sm:justify-end" id="header_actions">
            {/* Direct Support Button */}
            <a 
              href="https://link.mercadopago.com.br/madmacbrdev"
              target="_blank"
              rel="noopener noreferrer"
              className="bg-gradient-to-r from-rose-600 to-indigo-600 hover:from-rose-500 hover:to-indigo-500 text-white text-xs font-bold py-2 px-4 rounded-full transition-all flex items-center gap-2 shadow-md hover:shadow-indigo-500/20 cursor-pointer transform hover:-translate-y-0.5 duration-150 uppercase tracking-wider"
              id="btn_apoiar"
              title="Apoiar o Desenvolvimento com Mercado Pago"
            >
              <Heart className="w-3.5 h-3.5 fill-white text-rose-200 animate-pulse" />
              <span>Apoiar Projeto</span>
            </a>

            {/* Quick API stats or CEF Connection State */}
            <div className="flex items-center gap-4 bg-slate-900/50 border border-slate-800/80 rounded-full px-4 py-2">
              <div className="flex items-center gap-2">
                <span className={`w-2 h-2 rounded-full ${apiStatus.live ? "bg-green-500 animate-pulse" : "bg-amber-500 animate-pulse"}`}></span>
                <span className="text-xs font-medium text-slate-400 italic font-sans">{apiStatus.message}</span>
              </div>
              
              <button 
                onClick={fetchLotofacilHistory}
                disabled={apiStatus.fetching}
                className="bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-800 disabled:opacity-50 text-white text-xs font-bold py-1 px-4 rounded-full transition-all flex items-center gap-1.5 cursor-pointer"
                title="Sincronizar CEF"
                id="btn_sync"
              >
                <RefreshCw className={`w-3 h-3 ${apiStatus.fetching ? "animate-spin" : ""}`} />
                SINCRONIZAR
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Container Wrapper */}
      <main className="flex-grow max-w-7xl w-full mx-auto p-4 flex flex-col gap-6">

        {/* ECA / Test Version Warning Compliance Banner */}
        <div className="bg-slate-900 border border-amber-500/20 rounded-2xl p-5 shadow-lg relative overflow-hidden" id="eca_compliance_banner">
          {/* Subtle color highlight */}
          <div className="absolute top-0 left-0 w-2 h-full bg-gradient-to-b from-amber-500 to-amber-600"></div>
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-5 pl-4">
            <div className="flex items-start gap-4">
              <div className="p-3.5 bg-amber-500/10 border border-amber-500/20 rounded-xl text-amber-500 flex-shrink-0 flex items-center justify-center font-display font-extrabold text-sm sm:text-base select-none leading-none w-12 h-12">
                18+
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2 py-0.5 rounded text-[10px] bg-amber-500/15 text-amber-500 border border-amber-500/30 uppercase font-black tracking-widest font-mono">
                    Aviso de Homologação
                  </span>
                  <span className="px-2 py-0.5 rounded text-[10px] bg-slate-950 text-slate-400 border border-slate-800 uppercase font-bold tracking-wider font-mono">
                    ECA Digital
                  </span>
                </div>
                <h3 className="text-sm font-bold text-white mt-1.5 uppercase font-[#f8fafc] font-display tracking-wide">
                  Versão de Teste &middot; Conteúdo Proibido para Menores de 18 Anos
                </h3>
                <p className="text-xs text-slate-400 mt-1.5 leading-relaxed max-w-4xl">
                  Esta é uma plataforma conceitual de simulação estatística combinatória e de lógica de programação. Em conformidade com o <strong>ECA Digital (Estatuto da Criança e do Adolescente)</strong> associado a regulamentações de jogos de azar e prognósticos lotéricos, alertamos que o acesso e visualização das simulações são restritos e **proibidos para menores de 18 anos**.
                </p>
              </div>
            </div>
          </div>
          
          <div className="mt-4 pt-4 border-t border-slate-800/80 grid grid-cols-1 sm:grid-cols-3 gap-3.5 pl-4 text-[11px] text-slate-550">
            <div className="flex items-start gap-2">
              <span className="text-amber-500 font-mono font-bold">●</span>
              <span><strong>Finalidade Informativa:</strong> Ambiente de teste para estudos matemáticos sem uso de dinheiro real.</span>
            </div>
            <div className="flex items-start gap-2">
              <span className="text-amber-500 font-mono font-bold">●</span>
              <span><strong>Uso Restrito:</strong> Exclusivo para maiores de idade visando o fomento do raciocínio probabilístico.</span>
            </div>
            <div className="flex items-start gap-2">
              <span className="text-amber-500 font-mono font-bold">●</span>
              <span><strong>Jogo Responsável:</strong> Análises matemáticas ajudam no estudo histórico, mas a sorte é soberana.</span>
            </div>
          </div>
        </div>
        
        {/* Quick Horizontal Statistics Bar banner of last Concurso */}
        {lastDraw && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col md:flex-row items-center justify-between gap-5 shadow-lg" id="latest_draw_banner">
            <div className="flex items-center gap-3">
              <div className="p-3 bg-indigo-505/10 border border-indigo-500/25 rounded-xl text-indigo-400">
                <Calendar className="w-6 h-6 text-indigo-400" />
              </div>
              <div>
                <div className="text-[10px] text-indigo-400 uppercase tracking-widest font-bold font-display">Último Sorteio</div>
                <h2 className="text-lg font-bold text-slate-100 flex items-center gap-1.5">
                  Concurso <span className="text-white font-mono">{lastDraw.concurso}</span>
                </h2>
                <span className="text-xs text-slate-500">Data: {new Date(lastDraw.data).toLocaleDateString('pt-BR')}</span>
              </div>
            </div>

            {/* Balls drawn container */}
            <div className="flex flex-wrap gap-1.5 py-1 justify-center max-w-lg">
              {lastDraw.dezenas.map((num) => (
                <div 
                  key={num} 
                  className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center font-bold text-base shadow-md border font-mono transition duration-300 transform hover:scale-105 ${
                    isPrime(num) 
                      ? "bg-indigo-500/20 border border-indigo-500/50 text-indigo-300" 
                      : "bg-slate-800 border border-slate-700 text-slate-400"
                  }`}
                  title={`${num} - ${isPrime(num) ? "Número Primo" : "Número Comum"}`}
                >
                  {num.toString().padStart(2, '0')}
                </div>
              ))}
            </div>

            {/* Winners & status */}
            <div className="text-right md:border-l md:border-slate-800/60 pl-4 flex flex-col justify-center min-w-[180px]">
              {lastDraw.acumulado ? (
                <div className="bg-rose-500/10 border border-rose-500/20 rounded-xl px-4 py-2.5 flex flex-col items-center justify-center">
                  <span className="px-2 py-0.5 rounded text-[10px] bg-rose-500/15 text-rose-400 border border-rose-500/20 uppercase font-black tracking-widest">ACUMULOU!</span>
                  <div className="text-sm font-bold text-rose-300 mt-1 font-mono">
                    {lastDraw.acumuladoValor ? lastDraw.acumuladoValor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : "Acumulado"}
                  </div>
                </div>
              ) : (
                <div className="bg-indigo-500/10 border border-indigo-500/20 rounded-xl px-4 py-2.5 flex flex-col items-center justify-center">
                  <span className="px-2 py-0.5 rounded text-[10px] bg-indigo-500/15 text-indigo-400 border border-indigo-500/20 uppercase font-black tracking-widest">PREMIADO</span>
                  <div className="text-xs text-slate-300 mt-1">
                    Ganhadores 15: <strong className="text-indigo-300 font-mono">{lastDraw.ganhadors15 || 0}</strong>
                  </div>
                  <div className="text-xs text-slate-200 font-mono font-bold">
                    {lastDraw.rateio15 ? lastDraw.rateio15.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : "N/D"}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Dynamic Navigation Tabs */}
        <div className="bg-slate-900/40 p-1.5 rounded-full border border-slate-800 flex flex-wrap sm:flex-nowrap gap-1" id="nav_tabs">
          <button
            onClick={() => setActiveTab("dashboard")}
            className={`flex-1 min-w-[140px] flex items-center justify-center gap-2 py-2.5 px-4 rounded-full text-xs font-bold font-display uppercase tracking-wider transition-all duration-250 cursor-pointer ${
              activeTab === "dashboard"
                ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/20"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/30"
            }`}
            id="tab_dashboard"
          >
            <TrendingUp className="w-4 h-4" />
            Estatísticas & Gráficos
          </button>
          
          <button
            onClick={() => setActiveTab("fechamentos")}
            className={`flex-1 min-w-[140px] flex items-center justify-center gap-2 py-2.5 px-4 rounded-full text-xs font-bold font-display uppercase tracking-wider transition-all duration-250 cursor-pointer ${
              activeTab === "fechamentos"
                ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/20"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/30"
            }`}
            id="tab_fechamentos"
          >
            <Layers className="w-4 h-4" />
            Fechamento de Dezenas
          </button>

          <button
            onClick={() => setActiveTab("ia")}
            className={`flex-1 min-w-[140px] flex items-center justify-center gap-2 py-2.5 px-4 rounded-full text-xs font-bold font-display uppercase tracking-wider transition-all duration-250 cursor-pointer ${
              activeTab === "ia"
                ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/20"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/30"
            }`}
            id="tab_ia"
          >
            <Sparkles className="w-4 h-4" />
            Sugestão com IA Estatística
          </button>

          <button
            onClick={() => setActiveTab("historico")}
            className={`flex-1 min-w-[140px] flex items-center justify-center gap-2 py-2.5 px-4 rounded-full text-xs font-bold font-display uppercase tracking-wider transition-all duration-250 cursor-pointer ${
              activeTab === "historico"
                ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/20"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/30"
            }`}
            id="tab_historico"
          >
            <Calendar className="w-4 h-4" />
            Histórico Concursos
          </button>
        </div>

        {/* LOADING STATE FOR INITIAL DATA */}
        {loadingHistory && (
          <div className="flex-grow flex flex-col items-center justify-center py-20 gap-4" id="loading_screen">
            <div className="w-12 h-12 bg-indigo-600 rounded-xl flex items-center justify-center shadow-lg shadow-indigo-500/20 animate-spin">
              <RefreshCw className="w-6 h-6 text-white" />
            </div>
            <div className="text-center">
              <h3 className="text-base font-bold text-white font-display uppercase tracking-widest mt-2">Sincronizando Sistema...</h3>
              <p className="text-xs text-slate-500 font-mono mt-1">BUSCANDO E PROCESSANDO HISTÓRICO OFICIAL CEF</p>
            </div>
          </div>
        )}

        {/* SCREEN SECTION 1: DASHBOARD AND STATS */}
        {!loadingHistory && activeTab === "dashboard" && stats && (
          <div className="flex flex-col gap-6" id="dashboard_view">
            
            {/* Row 1: Quick Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6" id="stats_overview_cards">
              {/* Card 1: Frequent Numbers Summary */}
              <div className="bg-slate-900 border border-slate-800/80 rounded-2xl p-5 flex flex-col justify-between shadow-lg">
                <div>
                  <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-2 mb-2 font-display">
                    <TrendingUp className="w-4 h-4 text-indigo-400" />
                    DEZENAS MAIS FREQUENTES
                  </h3>
                  <p className="text-xs text-slate-400 mb-4">Números de maior recorrência histórica nos últimos {history.length} sorteios.</p>
                </div>
                <div className="flex items-center gap-2 flex-wrap justify-between">
                  {[...stats.frequencies]
                    .sort((a,b) => b.count - a.count)
                    .slice(0, 5)
                    .map((item, idx) => (
                      <div key={item.number} className="flex flex-col items-center bg-slate-950 border border-slate-800 p-2.5 rounded-xl min-w-[55px] flex-1 font-mono">
                        <span className="text-[10px] text-indigo-400 font-bold font-display">#{idx+1}</span>
                        <span className="w-8 h-8 rounded-full bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center text-sm font-bold text-indigo-300 mt-1 mb-1 shadow-inner">{item.number}</span>
                        <span className="text-[9px] text-slate-500 font-bold">{item.count} vezes</span>
                      </div>
                    ))}
                </div>
              </div>

              {/* Card 2: Highest Delays Summary */}
              <div className="bg-slate-900 border border-slate-800/80 rounded-2xl p-5 flex flex-col justify-between shadow-lg">
                <div>
                  <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-2 mb-2 font-display">
                    <AlertTriangle className="w-4 h-4 text-orange-400" />
                    DEZENAS MAIS ATRASADAS
                  </h3>
                  <p className="text-xs text-slate-400 mb-4 font-sans">Atraso em concursos consecutivos para encerramento do ciclo.</p>
                </div>
                <div className="flex items-center gap-2 flex-wrap justify-between">
                  {[...stats.frequencies]
                    .sort((a,b) => b.delay - a.delay)
                    .slice(0, 5)
                    .map((item) => (
                      <div key={item.number} className="flex flex-col items-center bg-slate-950 border border-slate-800 p-2.5 rounded-xl min-w-[55px] flex-1 font-mono">
                        <span className="text-[10px] text-orange-400 font-bold font-display">ATRASO</span>
                        <span className="w-8 h-8 rounded-full bg-orange-500/10 border border-orange-500/30 flex items-center justify-center text-sm font-bold text-orange-400 mt-1 mb-1 shadow-inner">{item.number}</span>
                        <span className="text-[9px] text-slate-500 font-bold">+{item.delay} concursos</span>
                      </div>
                    ))}
                </div>
              </div>

              {/* Card 3: Historical Filter Balance */}
              <div className="bg-slate-900 border border-slate-800/80 rounded-2xl p-5 shadow-lg flex flex-col justify-between">
                <div>
                  <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-2 mb-2 font-display">
                    <Sliders className="w-4 h-4 text-cyan-400" />
                    EQUILÍBRIO HISTÓRICO ÓTIMO
                  </h3>
                  <p className="text-xs text-slate-400 mb-4 font-sans">Métricas matemáticas ideais que acumulam maior volume estatístico.</p>
                </div>
                <div className="space-y-2">
                  {/* Metric 1 */}
                  <div className="flex items-center justify-between text-xs bg-slate-950 p-2.5 rounded-xl border border-slate-800 font-mono">
                    <span className="text-slate-400">Paridade:</span>
                    <span className="text-indigo-400 font-bold">8 Ímp / 7 Par</span>
                  </div>
                  {/* Metric 2 */}
                  <div className="flex items-center justify-between text-xs bg-slate-950 p-2.5 rounded-xl border border-slate-800 font-mono">
                    <span className="text-slate-400">Frequência Soma:</span>
                    <span className="text-indigo-400 font-bold">180 a 220</span>
                  </div>
                  {/* Metric 3 */}
                  <div className="flex items-center justify-between text-xs bg-slate-950 p-2.5 rounded-xl border border-slate-800 font-mono">
                    <span className="text-slate-400">Total Primos:</span>
                    <span className="text-indigo-400 font-bold">5 ou 6 dezenas</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Brazilian Volante Heatmap Grid */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-lg" id="volante_heatmap">
              <div className="flex flex-col md:flex-row justify-between md:items-center gap-4 mb-5">
                <div>
                  <h3 className="text-sm font-bold text-white flex items-center gap-2 font-display uppercase tracking-wide">
                    <BookOpen className="w-4 h-4 text-indigo-400" />
                    Mapa de Temperatura do Volante (25 Dezenas)
                  </h3>
                  <p className="text-xs text-slate-400 mt-1">Visão geral do total sorteios, indicando frequência e status de cada bola no volante.</p>
                </div>
                {/* Heatmap Legend */}
                <div className="flex flex-wrap gap-4 text-xs font-mono">
                  <div className="flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded bg-orange-500/10 border border-orange-500/30"></span>
                    <span className="text-slate-400 text-xs">Quente (Frequência Alta)</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded bg-slate-850 border border-slate-700"></span>
                    <span className="text-slate-400 text-xs">Normal</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded bg-cyan-500/10 border border-cyan-500/30"></span>
                    <span className="text-slate-400 text-xs">Frio (Frequência Baixa)</span>
                  </div>
                </div>
              </div>

              {/* Grid 25 balls */}
              <div className="grid grid-cols-5 sm:grid-cols-5 md:grid-cols-10 gap-3 max-w-4xl mx-auto py-2">
                {stats.frequencies.map((item) => {
                  const isHot = item.status === "hot";
                  const isCold = item.status === "cold";
                  
                  return (
                    <div 
                      key={item.number}
                      className={`relative flex flex-col items-center justify-center p-3 rounded-xl border font-mono transition duration-200 cursor-pointer ${
                        isHot 
                          ? "bg-orange-500/5 border-orange-500/20 hover:border-orange-500" 
                          : isCold 
                          ? "bg-cyan-500/5 border-cyan-500/20 hover:border-cyan-500" 
                          : "bg-slate-950 border-slate-850 hover:border-slate-800"
                      }`}
                    >
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center font-extrabold text-sm border ${
                        isHot 
                          ? "bg-orange-500/20 text-orange-400 border-orange-500/50" 
                          : isCold 
                          ? "bg-cyan-500/20 text-cyan-400 border-cyan-500/50" 
                          : "bg-slate-850 text-slate-350 border-slate-700"
                      }`}>
                        {item.number.toString().padStart(2, '0')}
                      </div>
                      <div className="text-[10px] text-slate-300 font-bold mt-1.5">{item.percentage}%</div>
                      <div className="text-[9px] text-slate-500">{item.count} draws</div>
                      {item.delay > 0 && (
                        <div className="absolute -top-1.5 -right-1 px-1.5 py-0.5 rounded bg-rose-500/10 text-rose-400 border border-rose-500/25 text-[8px] font-bold">
                          +{item.delay}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Row 3: Recharts Graphics (Interactive Dashboard) */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6" id="charts_panel">
              
              {/* Graphic 1: Frequency occurrences */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg flex flex-col">
                <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 font-display flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-indigo-400" />
                  OCORRÊNCIAS HISTÓRICAS POR DEZENA
                </h3>
                <p className="text-xs text-slate-400 mb-4">Total de vezes em que cada número foi sorteado (1 a 25).</p>
                
                <div className="h-64 sm:h-72 w-full mt-2">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart 
                      data={stats.frequencies} 
                      margin={{ top: 10, right: 10, left: -20, bottom: 5 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                      <XAxis dataKey="number" stroke="#94a3b8" fontSize={11} fontStyle="mono" />
                      <YAxis stroke="#94a3b8" fontSize={11} />
                      <Tooltip 
                        contentStyle={{ backgroundColor: "#020617", border: "1px solid #1e293b", borderRadius: "10px" }}
                        labelStyle={{ fontStyle: "mono", fontWeight: "bold", color: "#f8fafc" }}
                        itemStyle={{ color: "#818cf8" }}
                      />
                      <Bar dataKey="count" radius={[3, 3, 0, 0]}>
                        {stats.frequencies.map((entry, index) => {
                          const isHot = entry.status === "hot";
                          const isCold = entry.status === "cold";
                          const color = isHot ? "#f97316" : isCold ? "#06b6d4" : "#6366f1";
                          return <Cell key={`cell-${index}`} fill={color} />;
                        })}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Graphic 2: Line Plot History of Sum values */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg flex flex-col">
                <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 font-display flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-indigo-400" />
                  EVOLUÇÃO E OSCILAÇÃO DA SOMA
                </h3>
                <p className="text-xs text-slate-400 mb-4">Soma das dezenas do concurso (Últimos 20 concursos). Equilíbrio regulado: 180-220.</p>
                
                <div className="h-64 sm:h-72 w-full mt-2">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart 
                      data={[...history].reverse().slice(-20)} 
                      margin={{ top: 10, right: 10, left: -20, bottom: 5 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                      <XAxis dataKey="concurso" stroke="#94a3b8" fontSize={10} fontStyle="mono" />
                      <YAxis stroke="#94a3b8" fontSize={10} domain={['dataMin - 10', 'dataMax + 10']} />
                      <Tooltip 
                        contentStyle={{ backgroundColor: "#020617", border: "1px solid #1e293b", borderRadius: "10px" }}
                        labelStyle={{ fontStyle: "mono", fontWeight: "bold", color: "#f8fafc" }}
                        itemStyle={{ color: "#d97706" }}
                      />
                      <Line 
                        type="monotone" 
                        dataKey={(draw) => draw.dezenas.reduce((a:number,b:number)=>a+b, 0)} 
                        name="Soma Concurso"
                        stroke="#6366f1" 
                        strokeWidth={2.5} 
                        dot={{ r: 4, stroke: "#818cf8", strokeWidth: 1, fill: "#312e81" }} 
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* Row 4: Side By Side Mini Charts for Parity and Primes */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6" id="distribution_grid">
              
              {/* Parity counts */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg">
                <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 font-display">Distribuição de Paridade (Ímpares / Pares)</h3>
                <p className="text-xs text-slate-400 mb-4">A recorrência da contagem de ímpares/pares nos concursos carregados.</p>
                
                <div className="space-y-2 max-h-[220px] overflow-y-auto">
                  {stats.oddEvenDistribution.slice(0, 4).map((entry, idx) => (
                    <div key={idx} className="flex items-center justify-between text-xs bg-slate-950 p-3 rounded-xl border border-slate-850/80">
                      <span className="font-mono text-slate-350 font-bold">{entry.odd} Ímpares / {entry.even} Pares</span>
                      <div className="flex-1 max-w-[120px] mx-3 bg-slate-850 h-2 rounded-full overflow-hidden">
                        <div 
                          className="bg-indigo-500 h-full rounded-full" 
                          style={{ width: `${(entry.count / stats.totalDraws) * 100}%` }}
                        ></div>
                      </div>
                      <span className="font-mono text-indigo-400 font-bold">{entry.count} concursos</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Prime digits ratio */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg">
                <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 font-display">Distribuição de Números Primos</h3>
                <p className="text-xs text-slate-400 mb-4 font-sans">Volumetria de primos (2, 3, 5, 7, 11, 13, 17, 19, 23) por sorteio.</p>
                
                <div className="space-y-2 max-h-[220px] overflow-y-auto">
                  {stats.primeDistribution.map((entry, idx) => (
                    <div key={idx} className="flex items-center justify-between text-xs bg-slate-950 p-3 rounded-xl border border-slate-850/80">
                      <span className="font-mono text-slate-350 font-bold">{entry.count} Primos</span>
                      <div className="flex-1 max-w-[120px] mx-3 bg-slate-850 h-2 rounded-full overflow-hidden">
                        <div 
                          className="bg-cyan-500 h-full rounded-full" 
                          style={{ width: `${(entry.total / stats.totalDraws) * 100}%` }}
                        ></div>
                      </div>
                      <span className="font-mono text-cyan-400 font-bold">{entry.total} concursos</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

          </div>
        )}

        {/* SCREEN SECTION 2: FECHAMENTOS (LOTTERY COMBINATORIAL ENGINE) */}
        {!loadingHistory && activeTab === "fechamentos" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6" id="fechamentos_view">
            
            {/* Left side column: presets & ticket picker */}
            <div className="lg:col-span-5 flex flex-col gap-6">
              
              {/* Box 1: Configuration list */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg">
                <h3 className="text-sm font-bold text-white flex items-center gap-2 mb-3 uppercase font-display tracking-wider">
                  <Sliders className="w-4 h-4 text-indigo-400" />
                  1. Configurar Fechamento
                </h3>
                
                <div className="space-y-4">
                  <div>
                    <label className="text-[11px] uppercase tracking-wider text-slate-500 block mb-1.5 font-bold">Modelo de Fechamento Matemático:</label>
                    <select
                      value={selectedPreset}
                      onChange={(e) => {
                        setSelectedPreset(e.target.value);
                        setSelectedNumbers([]);
                        setGeneratedGames([]);
                      }}
                      className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 rounded-xl p-3 text-xs text-indigo-300 focus:outline-none transition cursor-pointer"
                      id="select_preset"
                    >
                      {FECHAMENTO_PRESETS.map((preset) => (
                        <option key={preset.id} value={preset.id} className="bg-slate-950">
                          {preset.name} ({preset.minGames} jogos)
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="p-3.5 bg-slate-950 rounded-xl border border-slate-850 text-xs">
                    <p className="text-slate-400 leading-relaxed font-sans">{currentPreset.description}</p>
                    <div className="mt-4 pt-3 border-t border-slate-800/60 flex justify-between font-mono text-[10px]">
                      <div>
                        Dezenas a selecionar: <span className="text-indigo-400 font-bold">{currentPreset.dezenasToSelect}</span>
                      </div>
                      <div>
                        Mínimo Jogos: <span className="text-indigo-400 font-bold">{currentPreset.minGames}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Box 2: Ticket board */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col shadow-lg">
                <div className="flex justify-between items-center mb-3">
                  <div>
                    <h3 className="text-sm font-bold text-white uppercase font-display tracking-wider flex items-center gap-2">
                      <Sliders className="w-4 h-4 text-indigo-400" />
                      2. Selecionar Dezenas
                    </h3>
                    <p className="text-xs text-slate-400 mt-1">Marque exatamente <strong className="text-indigo-400 font-mono text-xs px-1.5 py-0.5 rounded bg-indigo-950/40 border border-indigo-500/20">{currentPreset.dezenasToSelect}</strong> dezenas no volante.</p>
                  </div>
                  {/* Selected count badge */}
                  <div className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold ${
                    selectedNumbers.length === currentPreset.dezenasToSelect 
                      ? "bg-indigo-500/15 text-indigo-400 border border-indigo-500/30" 
                      : "bg-slate-950 text-slate-550 border border-slate-800"
                  }`}>
                    {selectedNumbers.length} / {currentPreset.dezenasToSelect}
                  </div>
                </div>

                {/* 1 to 25 Caixa style Volante */}
                <div className="grid grid-cols-5 gap-2 my-2 bg-slate-950 p-4 rounded-xl border border-slate-850">
                  {Array.from({ length: 25 }, (_, i) => i + 1).map((num) => {
                    const isSelected = selectedNumbers.includes(num);
                    return (
                      <button
                        key={num}
                        onClick={() => handleNumberClick(num)}
                        className={`w-full py-2.5 rounded-lg flex flex-col items-center justify-center font-bold text-sm border font-mono transition duration-150 transform active:scale-95 cursor-pointer ${
                          isSelected 
                            ? "bg-indigo-600 text-white border-indigo-500 font-extrabold shadow-md shadow-indigo-500/20" 
                            : "bg-slate-900 hover:bg-slate-850 text-slate-350 border-slate-800"
                        }`}
                        id={`btn_num_${num}`}
                      >
                        {num.toString().padStart(2, '0')}
                      </button>
                    );
                  })}
                </div>

                {/* Board Quick actions bar */}
                <div className="flex flex-wrap gap-1.5 mt-3 pt-2">
                  <button 
                    onClick={selectHotNumbers}
                    className="flex-1 min-w-[70px] bg-slate-950 hover:bg-slate-800 text-orange-400 border border-orange-500/10 py-2 px-2 rounded-lg text-[10px] uppercase font-bold transition cursor-pointer"
                  >
                    Quentes
                  </button>
                  <button 
                    onClick={selectColdNumbers}
                    className="flex-1 min-w-[70px] bg-slate-950 hover:bg-slate-800 text-cyan-400 border border-cyan-500/10 py-2 px-2 rounded-lg text-[10px] uppercase font-bold transition cursor-pointer"
                  >
                    Frios
                  </button>
                  <button 
                    onClick={selectRandomNumbers}
                    className="flex-1 min-w-[70px] bg-slate-950 hover:bg-slate-800 text-slate-350 border border-slate-800 py-2 px-2 rounded-lg text-[10px] uppercase font-bold transition cursor-pointer"
                  >
                    Aleatório
                  </button>
                  <button 
                    onClick={clearSelection}
                    className="flex-1 min-w-[70px] bg-rose-950/20 hover:bg-rose-900/20 text-rose-400 border border-rose-500/15 py-2 px-2 rounded-lg text-[10px] uppercase font-bold transition cursor-pointer"
                  >
                    Limpar
                  </button>
                </div>

                {/* Submit generate trigger */}
                <button
                  onClick={handleGenerateGames}
                  disabled={selectedNumbers.length < currentPreset.dezenasToSelect}
                  className="w-full bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-850 disabled:opacity-50 text-white font-bold py-3.5 px-4 rounded-xl shadow-lg mt-4 transition duration-200 transform hover:-translate-y-0.5 flex items-center justify-center gap-2 text-sm cursor-pointer border border-transparent font-display tracking-wide uppercase"
                  id="btn_generate_comb"
                >
                  <Layers className="w-4 h-4" />
                  Gerar Jogos do Fechamento
                </button>
              </div>

            </div>

            {/* Right side column: Generated games preview list */}
            <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col min-h-[400px] shadow-lg">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-800 pb-3 mb-4">
                <div>
                  <h3 className="text-sm font-bold text-white flex items-center gap-2 font-display uppercase tracking-wider">
                    <CheckCircle2 className="w-4 h-4 text-indigo-400" />
                    Jogos Desdobrados ({generatedGames.length})
                  </h3>
                  <p className="text-xs text-slate-400 mt-1">As combinações prontas para preencher na cartela de aposta.</p>
                </div>

                {/* Exporter button */}
                {generatedGames.length > 0 && (
                  <button
                    onClick={() => handleExportCSV(generatedGames, `fechamento_${selectedPreset}`)}
                    className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 font-bold text-white text-xs rounded-xl transition duration-200 flex items-center gap-1.5 font-display shadow-md cursor-pointer"
                    id="btn_export_excel"
                  >
                    <Download className="w-3.5 h-3.5" />
                    EXPORTAR JOGOS
                  </button>
                )}
              </div>

              {/* No games state */}
              {generatedGames.length === 0 && (
                <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-500" id="empty_games_state">
                  <span className="w-12 h-12 rounded-xl bg-slate-950 flex items-center justify-center mb-4 border border-slate-850">
                    <Sliders className="w-5 h-5 text-indigo-400" />
                  </span>
                  <h4 className="text-slate-350 font-bold mb-1 font-display uppercase text-xs tracking-wider">Nenhum Jogo Gerado</h4>
                  <p className="text-xs max-w-sm text-slate-500">Escolha suas {currentPreset.dezenasToSelect} dezenas preferidas na coluna lateral esquerda e clique em <strong>Gerar Jogos do Fechamento</strong>.</p>
                </div>
              )}

              {/* Games Listing Table */}
              {generatedGames.length > 0 && (
                <div className="space-y-3 overflow-y-auto max-h-[500px] pr-1" id="games_list">
                  {generatedGames.map((game, index) => {
                    const statsAnalysis = analyzeGameCard(game, lastDraw?.dezenas);
                    const isSumIdeal = statsAnalysis.sum >= 180 && statsAnalysis.sum <= 220;
                    const isParityIdeal = statsAnalysis.odds === 8 || statsAnalysis.odds === 7;
                    const isPrimesIdeal = statsAnalysis.primes === 5 || statsAnalysis.primes === 6;

                    return (
                      <div 
                        key={index}
                        className="bg-slate-950 border border-slate-850 hover:border-slate-800 rounded-xl p-3 flex flex-col md:flex-row items-center justify-between gap-3 font-mono transition"
                      >
                        <div className="flex items-center gap-3 w-full md:w-auto">
                          {/* Jogo number index */}
                          <span className="text-xs font-bold bg-slate-900 border border-slate-800 text-slate-400 w-8 h-8 rounded-lg flex items-center justify-center">
                            #{index + 1}
                          </span>

                          {/* Combination balls inline list */}
                          <div className="flex flex-wrap gap-1">
                            {game.map(num => (
                              <span 
                                key={num}
                                className={`w-7 h-7 rounded flex items-center justify-center text-[11px] font-bold font-mono border ${
                                  selectedNumbers.includes(num)
                                    ? "bg-indigo-600/10 text-indigo-350 border-indigo-500/30"
                                    : "bg-slate-850 text-slate-500 border-slate-750"
                                }`}
                              >
                                {num.toString().padStart(2, '0')}
                              </span>
                            ))}
                          </div>
                        </div>

                        {/* Comb Stats specifications badges */}
                        <div className="flex flex-wrap gap-1.5 justify-end">
                          {/* Parity */}
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                            isParityIdeal 
                              ? "bg-indigo-500/10 text-indigo-400 border-indigo-500/20" 
                              : "bg-amber-500/10 text-amber-400 border-amber-500/20"
                          }`}>
                            {statsAnalysis.odds}Í / {statsAnalysis.evens}P
                          </span>
                          {/* Primes */}
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                            isPrimesIdeal 
                              ? "bg-cyan-500/10 text-cyan-400 border-cyan-500/20" 
                              : "bg-amber-500/10 text-amber-400 border-amber-500/20"
                          }`}>
                            Primos: {statsAnalysis.primes}
                          </span>
                          {/* Sum */}
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                            isSumIdeal 
                              ? "bg-indigo-500/10 text-indigo-400 border-indigo-500/20" 
                              : "bg-amber-500/10 text-amber-400 border-amber-500/10"
                          }`}>
                            Soma: {statsAnalysis.sum}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

          </div>
        )}

        {/* SCREEN SECTION 3: AI SUGGESTION TOOL (GEMINI SERVICE INTEGRATION) */}
        {!loadingHistory && activeTab === "ia" && (
          <div className="flex flex-col gap-5 font-sans" id="ia_view">
            
            {/* Call to action panel */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 relative overflow-hidden flex flex-col md:flex-row items-center justify-between gap-6 shadow-lg" id="ai_cta_banner">
              <div className="flex items-start gap-4">
                <div className="p-3.5 bg-indigo-500/10 border border-indigo-500/20 rounded-xl text-indigo-400">
                  <Sparkles className="w-8 h-8 animate-pulse text-indigo-400" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white tracking-tight uppercase font-display">IA Estatística (Gemini)</h3>
                  <p className="text-xs text-slate-400 max-w-2xl leading-relaxed mt-1">
                    Nosso algoritmo avalia o comportamento dinâmico e o ciclo recente de ocorrências e atrasos das dezenas direto do histórico oficial. Ele gera palpites com alto valor esperado, combinando regras probabilísticas.
                  </p>
                </div>
              </div>

              {/* API button action */}
              <button
                onClick={fetchAISuggestions}
                disabled={loadingAI}
                className="w-full md:w-auto bg-indigo-600 hover:bg-indigo-500 text-white disabled:bg-slate-800 disabled:opacity-50 py-3.5 px-6 font-bold text-xs uppercase tracking-wider rounded-xl shadow-md transition duration-200 flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer border border-transparent font-display"
                id="btn_request_ia"
              >
                {loadingAI ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin text-white" />
                    ANALISANDO MATRIZ...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 text-white" />
                    Gerar Palpites
                  </>
                )}
              </button>
            </div>

            {/* Error handling */}
            {aiError && (
              <div className="bg-rose-500/10 border border-rose-500/20 rounded-2xl p-5 text-xs flex items-start gap-3 text-rose-300 shadow-md">
                <AlertTriangle className="w-5 h-5 text-rose-400 flex-shrink-0" />
                <div>
                  <h4 className="font-bold font-display uppercase text-xs">Erro na Execução da IA</h4>
                  <p className="mt-1 leading-relaxed text-rose-400/95">{aiError}</p>
                  <p className="mt-2 text-[10px] text-slate-500">Verifique se você registrou e ativou sua chave secreta GEMINI_API_KEY no painel de configurações.</p>
                </div>
              </div>
            )}

            {/* Loading AI spinner placeholder */}
            {loadingAI && (
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-12 flex flex-col items-center justify-center text-center gap-4 shadow-lg">
                <div className="w-12 h-12 bg-indigo-600 rounded-xl flex items-center justify-center animate-spin shadow-lg shadow-indigo-500/20">
                  <RefreshCw className="w-6 h-6 text-white" />
                </div>
                <div>
                  <h4 className="text-slate-200 font-bold uppercase font-display text-xs tracking-wider">Mapeando Matriz Probabilística...</h4>
                  <p className="text-xs text-slate-500 max-w-sm mt-1.5 font-sans">O Gemini está analisando as dezenas quentes, dezenas frias e o ciclo de atrasos recentes para gerar palpites de 15 dezenas com alta aderência histórica.</p>
                </div>
              </div>
            )}

            {/* Suggestions Presentation Screen */}
            {!loadingAI && aiResponse && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6" id="ai_results_grid">
                
                {/* Visual Description Commentary */}
                <div className="lg:col-span-4 bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col gap-4 shadow-lg">
                  <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
                    <BookOpen className="w-4 h-4 text-indigo-400" />
                    <h3 className="text-xs uppercase tracking-wider font-bold text-slate-350 font-display">Análise Narrativa do Gemini</h3>
                  </div>
                  
                  <div className="text-xs text-slate-350 font-sans leading-relaxed space-y-3 bg-slate-950 p-4 rounded-xl border border-slate-850">
                    {aiResponse.analysisText.split('\n\n').map((para, pIdx) => (
                      <p key={pIdx}>{para}</p>
                    ))}
                  </div>
                  
                  <div className="p-3.5 bg-indigo-500/5 rounded-xl border border-indigo-500/10 text-[10px] text-slate-500 flex items-start gap-2.5 leading-normal mt-auto">
                    <HelpCircle className="w-4 h-4 text-indigo-400 flex-shrink-0" />
                    <span>Os palpites gerados estão limitados idealmente aos padrões de 15 dezenas com alta frequência estatística e balances históricos ótimos.</span>
                  </div>
                </div>

                {/* Comb suggestion list */}
                <div className="lg:col-span-8 flex flex-col gap-4">
                  
                  <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col gap-3 shadow-lg">
                    <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3 border-b border-slate-800 pb-3 mb-2">
                      <div>
                        <h3 className="text-sm font-bold text-white uppercase font-display tracking-wide">Palpites Inteligentes Sugeridos</h3>
                        <p className="text-xs text-slate-400 mt-1">Clique em "Exportar" ou "Usar no Volante" para preencher seu fechamento.</p>
                      </div>
                      
                      <button
                        onClick={() => handleExportCSV(aiResponse.suggestedCombinations.map(c => c.numbers), "palpites_ia")}
                        className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 font-bold text-white text-xs rounded-xl transition duration-200 flex items-center gap-1.5 font-display shadow-md cursor-pointer"
                        id="btn_export_ia"
                      >
                        <Download className="w-3.5 h-3.5" />
                        EXPORTAR PALPITES
                      </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4" id="ai_tickets_cards">
                      {aiResponse.suggestedCombinations.map((item, idx) => {
                        const isSumIdeal = item.sum >= 180 && item.sum <= 220;
                        const isPrimesIdeal = item.primesCount === 5 || item.primesCount === 6;

                        return (
                          <div 
                            key={idx}
                            className="bg-slate-950 border border-slate-850 hover:border-slate-800 p-4 rounded-2xl flex flex-col justify-between gap-3 font-mono transition shadow-sm"
                          >
                            {/* Card badge header */}
                            <div className="flex justify-between items-center text-xs border-b border-slate-900 pb-2.5">
                              <span className="font-bold text-indigo-400 flex items-center gap-1.5 font-display uppercase tracking-wider">
                                <Sparkles className="w-3.5 h-3.5 animate-pulse" />
                                Sugestão #{idx+1}
                              </span>
                              
                              <button 
                                onClick={() => applyNumbersToBoard(item.numbers)}
                                className="text-[10px] text-indigo-400 hover:text-indigo-300 hover:underline flex items-center font-bold cursor-pointer"
                                title="Importar para o volante para fazer fechamentos customizados"
                              >
                                Usar no Volante
                                <ChevronRight className="w-3 h-3 text-indigo-400" />
                              </button>
                            </div>

                            {/* Ticket drawn display */}
                            <div className="flex flex-wrap gap-1.5 py-1 justify-center">
                              {item.numbers.map(num => (
                                <span 
                                  key={num}
                                  className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold font-mono border ${
                                    isPrime(num)
                                      ? "bg-indigo-500/10 text-indigo-300 border-indigo-500/25 font-extrabold"
                                      : "bg-slate-805 text-slate-350 border-slate-750"
                                  }`}
                                >
                                  {num.toString().padStart(2, '0')}
                                </span>
                              ))}
                            </div>

                            {/* Stat details inside ticket */}
                            <div className="grid grid-cols-3 gap-1 bg-slate-900 border border-slate-850 p-2 rounded-xl text-[10px] font-mono">
                              <div className="text-center">
                                <span className="text-slate-500 block">Soma</span>
                                <span className={`font-bold ${isSumIdeal ? "text-indigo-400" : "text-amber-400"}`}>{item.sum}</span>
                              </div>
                              <div className="text-center">
                                <span className="text-slate-500 block">Primos</span>
                                <span className={`font-bold ${isPrimesIdeal ? "text-cyan-400" : "text-amber-400"}`}>{item.primesCount}</span>
                              </div>
                              <div className="text-center col-span-1">
                                <span className="text-slate-500 block">Paridade</span>
                                <span className="font-bold text-slate-300 whitespace-nowrap text-[9px]">{item.parity}</span>
                              </div>
                            </div>

                            {/* IA Paragraph explanation */}
                            <p className="text-[10px] text-slate-450 mt-1 leading-normal italic font-sans font-medium border-l border-indigo-500/40 pl-2">
                              {item.justification}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                </div>

              </div>
            )}

            {/* AI instruction note if empty */}
            {!loadingAI && !aiResponse && (
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-10 flex flex-col items-center justify-center text-center shadow-lg">
                <Sparkles className="w-12 h-12 text-indigo-400 mb-3 animate-pulse" />
                <h4 className="text-slate-300 font-bold mb-1 font-display uppercase text-xs tracking-wider">Mecanismo Prontificado</h4>
                <p className="text-xs text-slate-500 max-w-sm mt-1.5 leading-relaxed font-sans">Para solicitar palpites estatísticos inteligentes gerados com o Gemini, clique no botão <strong>Sugerir Combinações Ótimas</strong> acima.</p>
              </div>
            )}

          </div>
        )}

        {/* SCREEN SECTION 4: CONCURSOS HISTORY LIST */}
        {!loadingHistory && activeTab === "historico" && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col gap-4 font-mono shadow-lg" id="results_history_view">
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-2 uppercase font-display tracking-wider">
                <Calendar className="w-4 h-4 text-indigo-400" />
                Histórico Geral de Concursos ({history.length})
              </h3>
              <p className="text-xs text-slate-400 font-sans mt-0.5">Tabela detalhada de todos os concursos carregados em ordem cronológica reversa.</p>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-800">
              <table className="w-full text-xs text-left text-slate-350">
                <thead className="bg-slate-950 text-slate-400 border-b border-slate-800 uppercase font-display text-[10px] tracking-wider">
                  <tr>
                    <th className="p-3.5 text-center">Concurso</th>
                    <th className="p-3.5">Data Sorteio</th>
                    <th className="p-3.5">Dezenas Sorteadas</th>
                    <th className="p-3.5 text-center">Soma</th>
                    <th className="p-3.5 text-center">Ímpares</th>
                    <th className="p-3.5 text-center">Primos</th>
                    <th className="p-3.5 text-right">Acumulado / Rateio 15 Pontos</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 bg-slate-900/40 font-sans">
                  {history.map((draw) => {
                    const dezenasSum = draw.dezenas.reduce((a, b) => a + b, 0);
                    const odds = draw.dezenas.filter(n => n % 2 !== 0).length;
                    const primesCount = draw.dezenas.filter(n => isPrime(n)).length;

                    return (
                      <tr key={draw.concurso} className="hover:bg-slate-805 transition font-mono">
                        <td className="p-3.5 font-bold text-center text-white">{draw.concurso}</td>
                        <td className="p-3.5 font-sans text-slate-400 text-xs">{new Date(draw.data).toLocaleDateString('pt-BR')}</td>
                        <td className="p-3.5">
                          <div className="flex gap-1 flex-wrap">
                            {draw.dezenas.map((n) => (
                              <span 
                                key={n} 
                                className={`w-6 h-6 rounded flex items-center justify-center font-bold text-[10px] border ${
                                  isPrime(n) 
                                    ? "bg-indigo-600/10 text-indigo-305 border-indigo-500/25" 
                                    : "bg-slate-950 text-slate-400 border-slate-800"
                                }`}
                              >
                                {n.toString().padStart(2, '0')}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="p-3.5 text-center text-indigo-300 font-bold">{dezenasSum}</td>
                        <td className="p-3.5 text-center text-slate-400">{odds}Í / {15 - odds}P</td>
                        <td className="p-3.5 text-center text-cyan-405 font-bold">{primesCount}</td>
                        <td className="p-3.5 text-right font-sans">
                          {draw.acumulado ? (
                            <span className="text-rose-405 text-[10px] font-bold bg-rose-950/20 px-2 py-1 rounded border border-rose-500/20 uppercase tracking-wide">
                              ACUMULADO: {draw.acumuladoValor ? draw.acumuladoValor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : "Sim"}
                            </span>
                          ) : (
                            <div className="leading-tight">
                              <div className="text-[11px] text-emerald-450 font-bold">R$ {draw.rateio15 ? draw.rateio15.toLocaleString('pt-BR') : "0,00"}</div>
                              <div className="text-[9px] text-slate-500 font-mono">{draw.ganhadors15 || 0} ganhador{draw.ganhadors15 !== 1 ? "es" : ""}</div>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

      </main>

       {/* Footer copyright info */}
       <footer className="border-t border-slate-905 bg-slate-950 py-8 text-xs text-slate-500 font-sans" id="footer_banner">
         <div className="max-w-7xl mx-auto px-4 flex flex-col gap-5">
           <div className="flex flex-col md:flex-row items-center justify-between gap-4 border-b border-slate-900 pb-5">
             <p className="text-slate-500/80 text-center md:text-left">
               Lotofácil Pro Analytics &copy; 2026. Desenvolvido para fins estritamente analíticos combinatórios.
             </p>
             <div className="flex items-center gap-2.5 bg-slate-900/60 p-2 rounded-xl border border-slate-800">
               <span className="w-7 h-7 bg-amber-500/10 border border-amber-500/25 text-amber-500 rounded-lg flex items-center justify-center font-bold text-xs select-none">
                 18+
               </span>
               <div className="text-left font-mono text-[9px] leading-tight">
                 <div className="text-slate-400 font-bold uppercase tracking-wider">VERSÃO DE TESTE</div>
                 <div className="text-slate-500">PROIBIDO PARA MENORES DE 18 ANOS</div>
               </div>
             </div>
           </div>
           
           <div className="flex flex-col lg:flex-row items-center justify-between gap-3 text-[9px] text-slate-600 line-height-relaxed">
             <p className="text-center lg:text-left max-w-4xl">
               Aviso legal: Este portal é um simulador de testes de prognósticos matemáticos e estatísticos. Ele não possui ligação com a Caixa Econômica Federal e não intermedia nenhum tipo de aposta financeira. Em cumprimento ao <strong>ECA Digital</strong>, informamos que ferramentas lotéricas e análises probabilísticas de jogos de azar são de uso proibido para menores de idade.
             </p>
             <p className="flex items-center gap-1.5 font-mono text-slate-600 font-bold whitespace-nowrap">
               JOGO RESPONSÁVEL &bull; ECA DIGITAL
             </p>
           </div>
         </div>
       </footer>
    </div>
  );
}
