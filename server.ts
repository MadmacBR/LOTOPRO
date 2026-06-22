import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import dotenv from "dotenv";
import { GoogleGenAI, Type } from "@google/genai";
import { PRE_SEEDED_DRAWS } from "./src/data/lotofacilHistory";

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Middleware to parse JSON
  app.use(express.json());

  // Initialize Gemini API client
  const apiKey = process.env.GEMINI_API_KEY;
  let ai: GoogleGenAI | null = null;
  if (apiKey && apiKey !== "MY_GEMINI_API_KEY") {
    ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
  }

  // API router / endpoints
  app.get("/api/lotofacil/results", async (req, res) => {
    try {
      console.log("Fetching live results from Caixa API...");
      // Fetch from loteriascaixa-api heroku or another backup API
      const response = await fetch("https://loteriascaixa-api.herokuapp.com/api/lotofacil", {
        headers: { "Accept": "application/json" }
      });
      
      if (!response.ok) {
        throw new Error(`External API returned status ${response.status}`);
      }
      
      const data = await response.json();
      
      if (!Array.isArray(data)) {
        throw new Error("Caixa API did not return an array of draws");
      }

      // Map heroku API format to LotofacilDraw
      const mapped = data.slice(0, 100).map((item: any) => {
        // heroku format is typically dezenas as array of strings, like ["01", "03", ...]
        const parsedDezenas = Array.isArray(item.dezenas) 
          ? item.dezenas.map((d: any) => typeof d === 'string' ? parseInt(d, 10) : d)
          : [];
          
        return {
          concurso: item.concurso,
          data: item.dataConcurso || item.data || "",
          dezenas: parsedDezenas.sort((a,b) => a - b),
          acumulado: item.acumulado || false,
          ganhadors15: item.premiacoes?.[0]?.ganhadores || 0,
          rateio15: item.premiacoes?.[0]?.valorRateio || 0,
          acumuladoValor: item.valorAcumuladoPrincipal || 0
        };
      });

      console.log(`Successfully parsed ${mapped.length} live draws!`);
      res.json({ success: true, fallback: false, draws: mapped });
    } catch (err: any) {
      console.error("Caixa API request error:", err.message);
      // Fallback to static history
      res.json({ 
        success: false, 
        fallback: true, 
        draws: PRE_SEEDED_DRAWS, 
        message: "Não foi possível conectar à Caixa Econômica Federal. Exibindo dados locais atualizados." 
      });
    }
  });

  // IA combination suggestions
  app.post("/api/lotofacil/suggest-ai", async (req, res) => {
    try {
      const { drawsHistory } = req.body;
      const historyToAnalyze = drawsHistory || PRE_SEEDED_DRAWS;

      if (!ai) {
        return res.status(503).json({ 
          error: "Chave do Gemini API não configurada. Configure a GEMINI_API_KEY no painel de Secrets." 
        });
      }

      const promptText = `Você é um doutor em estatística especializado em análise combinatória e padrões de probabilidade aplicados à Lotofácil da Caixa Econômica Federal.
Analise as dezenas e o comportamento geral dos últimos sorteios fornecidos.
Sugira exatamente 4 combinações de 15 números exclusivos (de 1 a 25) que respeitam as proporções clássicas mais frequentes da Lotofácil:
- Paridade equilibrada: 8 ímpares e 7 pares (ou vice-versa)
- Quantidade correta de dezenas primas: cerca de 5 ou 6 primos (do conjunto: 2, 3, 5, 7, 11, 13, 17, 19, 23)
- Soma total das dezenas: entre 180 e 220
- Repetições do concurso anterior: tipicamente repete entre 8 e 10 dezenas do sorteio anterior.

Dados reais dos últimos concursos em formato JSON:
${JSON.stringify(historyToAnalyze.slice(0, 15))}

Suas sugestões devem ser matematicamente viáveis (cada dezenas contendo exatamente 15 números distintos de 1 a 25, ordenados de forma crescente).
Preencha a resposta exatamente conforme a estrutura JSON solicitada.`;

      console.log("Calling Gemini API with model gemini-3.5-flash...");
      const completion = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: promptText,
        config: {
          systemInstruction: "Você é um gerador estatístico avançado de palpites de loteria estruturado em JSON.",
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              suggestedCombinations: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    numbers: {
                      type: Type.ARRAY,
                      items: { type: Type.INTEGER },
                      description: "Lista ordenada com exatamente 15 dezenas sugeridas."
                    },
                    justification: {
                      type: Type.STRING,
                      description: "Justificativa técnica estatística e de equilíbrio histórico."
                    },
                    parity: {
                      type: Type.STRING,
                      description: "Configuração detalhada de paridade, por exemplo: '8 Ímpares / 7 Pares'."
                    },
                    primesCount: {
                      type: Type.INTEGER,
                      description: "Total de números primos presentes no palpite."
                    },
                    sum: {
                      type: Type.INTEGER,
                      description: "Soma de todos os 15 números sugeridos nesta combinação."
                    }
                  },
                  required: ["numbers", "justification", "parity", "primesCount", "sum"]
                },
                description: "Lista de 4 palpites inteligentes baseados nos dados históricos."
              },
              analysisText: {
                type: Type.STRING,
                description: "Breve análise do ciclo de dezenas atrasadas, ritmo de repetições e dicas adicionais."
              }
            },
            required: ["suggestedCombinations", "analysisText"]
          }
        }
      });

      const responseText = completion.text;
      if (!responseText) {
        throw new Error("Resposta recebida da Inteligência Artificial está vazia.");
      }

      const cleanJson = JSON.parse(responseText.trim());
      res.json({ success: true, ...cleanJson });
    } catch (err: any) {
      console.error("Gemini API Error:", err);
      res.status(500).json({ error: "Erro na IA Estatística: " + err.message });
    }
  });

  // Vite development integration
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    // Serve static files in production
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Lotofacil Pro Server running on port ${PORT}`);
  });
}

startServer();
