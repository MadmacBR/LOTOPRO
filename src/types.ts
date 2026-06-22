export interface LotofacilDraw {
  concurso: number;
  data: string;
  dezenas: number[];
  acumulado?: boolean;
  ganhadors15?: number;
  rateio15?: number;
  acumuladoValor?: number;
}

export interface FrequencyInfo {
  number: number;
  count: number;
  percentage: number;
  delay: number; // Quantidade de concursos desde a última aparição
  status: 'hot' | 'cold' | 'normal';
}

export interface StatsData {
  totalDraws: number;
  frequencies: FrequencyInfo[];
  oddEvenDistribution: { odd: number; even: number; count: number }[];
  primeDistribution: { count: number; total: number }[];
  sumDistribution: { range: string; count: number }[];
  repeatsDistribution: { repeats: number; count: number }[]; // números repetidos do concurso anterior
}

export interface FechamentoPreset {
  id: string;
  name: string;
  description: string;
  dezenasToSelect: number;
  guarantee: number; // Pontos garantidos (ex: 14)
  ifHit: number; // Se acertar X dezenas (ex: 15)
  minGames: number;
}

export interface AISuggestionResponse {
  suggestedCombinations: {
    numbers: number[];
    justification: string;
    parity: string; // ex: "8 Ímpares / 7 Pares"
    primesCount: number; // ex: 5 Primos
    sum: number;
  }[];
  analysisText: string;
}
