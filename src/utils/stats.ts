import { LotofacilDraw, StatsData, FrequencyInfo } from "../types";

const PRIMES = [2, 3, 5, 7, 11, 13, 17, 19, 23];

export function calculateStats(draws: LotofacilDraw[]): StatsData {
  const totalCount = draws.length;
  if (totalCount === 0) {
    return {
      totalDraws: 0,
      frequencies: [],
      oddEvenDistribution: [],
      primeDistribution: [],
      sumDistribution: [],
      repeatsDistribution: []
    };
  }

  // 1. Inicializar frequências e atrasos
  const numFrequencies: Record<number, number> = {};
  const numDelays: Record<number, number> = {};

  for (let i = 1; i <= 25; i++) {
    numFrequencies[i] = 0;
    numDelays[i] = -1; // -1 significa que ainda não computado
  }

  // Assumimos que draws está ordenado por concurso DESCENDENTE (o mais recente primeiro)
  const sortedDraws = [...draws].sort((a, b) => b.concurso - a.concurso);

  // Calcular contagens e atrasos
  sortedDraws.forEach((draw, drawIdx) => {
    draw.dezenas.forEach((num) => {
      if (num >= 1 && num <= 25) {
        numFrequencies[num]++;
        // Se ainda não anotamos o atraso (vimos o número pela primeira vez partindo do recente)
        if (numDelays[num] === -1) {
          numDelays[num] = drawIdx; // ex: se está no concurso mais recente, atraso é 0
        }
      }
    });
  });

  // Para números que nunca apareceram nos draws analisados
  for (let i = 1; i <= 25; i++) {
    if (numDelays[i] === -1) {
      numDelays[i] = totalCount;
    }
  }

  // Mapear para FrequencyInfo
  const frequenciesList: FrequencyInfo[] = [];
  for (let i = 1; i <= 25; i++) {
    const count = numFrequencies[i];
    frequenciesList.push({
      number: i,
      count,
      percentage: Math.round((count / totalCount) * 100),
      delay: numDelays[i],
      status: 'normal' // Definido logo abaixo com base no ranking
    });
  }

  // Definir quentes, frios e normais com base nas contagens
  // Ordenar para achar os limites
  const sortedByCount = [...frequenciesList].sort((a, b) => b.count - a.count);
  const hotThreshold = sortedByCount[6].count; // top 7 números são quentes (Lotofácil atrai muito equilíbrio)
  const coldThreshold = sortedByCount[sortedByCount.length - 7].count; // bottom 7 são frios

  frequenciesList.forEach((info) => {
    if (info.count >= hotThreshold) {
      info.status = 'hot';
    } else if (info.count <= coldThreshold) {
      info.status = 'cold';
    } else {
      info.status = 'normal';
    }
  });

  // 2. Paridade (Ímpar vs Par)
  const oddEvenCounts: Record<string, number> = {};
  sortedDraws.forEach((draw) => {
    const odds = draw.dezenas.filter((n) => n % 2 !== 0).length;
    const evens = 15 - odds;
    const key = `${odds} Ímpares / ${evens} Pares`;
    oddEvenCounts[key] = (oddEvenCounts[key] || 0) + 1;
  });

  const oddEvenDistribution = Object.entries(oddEvenCounts).map(([key, count]) => {
    // Extrai os inteiros
    const parts = key.match(/\d+/g);
    const odd = parts ? parseInt(parts[0], 10) : 0;
    const even = parts ? parseInt(parts[1], 10) : 0;
    return { odd, even, count };
  }).sort((a, b) => b.count - a.count);

  // 3. Primos
  const primeCounts: Record<number, number> = {};
  sortedDraws.forEach((draw) => {
    const primes = draw.dezenas.filter((n) => PRIMES.includes(n)).length;
    primeCounts[primes] = (primeCounts[primes] || 0) + 1;
  });

  const primeDistribution = Object.entries(primeCounts).map(([countStr, total]) => ({
    count: parseInt(countStr, 10),
    total
  })).sort((a, b) => a.count - b.count);

  // 4. Soma dezenas
  // Intervalos de soma padrão Lotofácil: < 160, 160-179, 180-199, 200-219, >=220
  const sumRanges = {
    "Abaixo de 160": 0,
    "160 a 179": 0,
    "180 a 199": 0,
    "200 a 219": 0,
    "220 ou mais": 0
  };

  sortedDraws.forEach((draw) => {
    const sum = draw.dezenas.reduce((acc, curr) => acc + curr, 0);
    if (sum < 160) sumRanges["Abaixo de 160"]++;
    else if (sum < 180) sumRanges["160 a 179"]++;
    else if (sum < 200) sumRanges["180 a 199"]++;
    else if (sum < 220) sumRanges["200 a 219"]++;
    else sumRanges["220 ou mais"]++;
  });

  const sumDistribution = Object.entries(sumRanges).map(([range, count]) => ({
    range,
    count
  }));

  // 5. Dezenas repetidas do concurso anterior
  const repeatCounts: Record<number, number> = {};
  for (let i = 0; i < sortedDraws.length - 1; i++) {
    const current = sortedDraws[i];
    const previous = sortedDraws[i + 1];
    
    // Contar duplicados entre atual e anterior
    const intersection = current.dezenas.filter((val) => previous.dezenas.includes(val));
    const count = intersection.length;
    repeatCounts[count] = (repeatCounts[count] || 0) + 1;
  }

  const repeatsDistribution = Object.entries(repeatCounts).map(([repStr, count]) => ({
    repeats: parseInt(repStr, 10),
    count
  })).sort((a,b) => a.repeats - b.repeats);

  return {
    totalDraws: totalCount,
    frequencies: frequenciesList.sort((a, b) => a.number - b.number),
    oddEvenDistribution,
    primeDistribution,
    sumDistribution,
    repeatsDistribution
  };
}
