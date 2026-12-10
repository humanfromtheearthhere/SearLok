import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import type { AiCitation, AiOverview, WebResult } from '../src/types/search.ts';

let cachedAiClient: GoogleGenAI | null = null;

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !apiKey.trim()) return null;
  if (!cachedAiClient) {
    cachedAiClient = new GoogleGenAI({
      apiKey: apiKey.trim(),
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedAiClient;
}

function safeDomain(rawUrl: string): string {
  try {
    return new URL(rawUrl).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

function buildFavicon(domain: string): string {
  if (!domain) return '';
  return `https://icons.duckduckgo.com/ip3/${encodeURIComponent(domain)}.ico`;
}

export interface GroundedSearchBundle {
  overview: AiOverview;
  webResults: WebResult[];
}

export async function runGeminiGroundedSearch(
  query: string,
  language = 'en',
  region = 'US'
): Promise<GroundedSearchBundle | null> {
  const ai = getAiClient();
  if (!ai) return null;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Provide a concise, authoritative, helpful search overview for the query: "${query}".
Respond in language "${language}" tailored for region "${region}".
Keep the response clear, factual, and well-structured with:
1. A direct 2-3 sentence executive summary answering the query immediately.
2. Up to 4 short key points if helpful.
Do not use markdown headers (#). Keep prose natural and scannable.`,
      config: {
        tools: [{ googleSearch: {} }],
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });

    const rawText = (response.text || '').trim();
    if (!rawText) return null;

    const lines = rawText
      .split(/\n+/)
      .map((l) => l.trim())
      .filter(Boolean);

    const bullets: string[] = [];
    const summaryParts: string[] = [];

    for (const line of lines) {
      if (/^[-*•]\s+/.test(line) || /^\d+\.\s+/.test(line)) {
        bullets.push(line.replace(/^([-*•]|\d+\.)\s+/, '').replace(/\*\*/g, ''));
      } else {
        summaryParts.push(line.replace(/\*\*/g, ''));
      }
    }

    const summary = summaryParts.join(' ').trim() || rawText.replace(/\*\*/g, '');

    const rawChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
    const citations: AiCitation[] = [];
    const webResults: WebResult[] = [];
    const seenUrls = new Set<string>();

    rawChunks.forEach((chunk, idx) => {
      const uri = chunk.web?.uri;
      const title = chunk.web?.title;
      if (!uri || seenUrls.has(uri)) return;
      seenUrls.add(uri);
      const domain = safeDomain(uri);
      const cleanTitle = title || domain || 'Web Source';

      citations.push({
        title: cleanTitle,
        url: uri,
        domain: domain || 'web',
      });

      webResults.push({
        id: `gemini-g-${idx}-${domain}`,
        title: cleanTitle,
        url: uri,
        displayUrl: `${domain}${uri.length > 48 ? '/...' : ''}`,
        siteName: cleanTitle.split(' - ')[0]?.slice(0, 28) || domain,
        hostname: domain,
        faviconUrl: buildFavicon(domain),
        snippet: `Verified Google-grounded source covering ${query} from ${domain}.`,
      });
    });

    const followUpQuestions = [
      `Key facts about ${query}`,
      `Latest updates on ${query}`,
      `Best resources for ${query}`,
    ];

    return {
      overview: {
        summary,
        bullets: bullets.slice(0, 4),
        citations: citations.slice(0, 6),
        followUpQuestions,
        poweredBy: 'gemini',
      },
      webResults,
    };
  } catch (err) {
    console.warn('Gemini grounded search unavailable, falling back to multi-provider index:', err);
    return null;
  }
}

export async function runGeminiFollowUp(
  query: string,
  followUp: string,
  pageContext?: string
): Promise<{ answer: string; citations: AiCitation[] }> {
  const ai = getAiClient();
  if (!ai) {
    return {
      answer: `Based on live search index records for "${query}", "${followUp}" connects to primary reference articles and verified documentation available in the results below.`,
      citations: [],
    };
  }

  try {
    const prompt = pageContext
      ? `The user is currently viewing a webpage (${query}). Page context: ${pageContext.slice(0, 3500)}\n\nUser question: ${followUp}\nProvide a clear, direct, concise answer.`
      : `Original search query: "${query}". Follow-up question: "${followUp}". Provide a concise, accurate, grounded answer in plain paragraphs and short points.`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        tools: pageContext ? undefined : [{ googleSearch: {} }],
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });

    const answer = (response.text || '').trim().replace(/\*\*/g, '');
    const rawChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
    const citations: AiCitation[] = [];
    const seen = new Set<string>();

    for (const chunk of rawChunks) {
      const uri = chunk.web?.uri;
      if (!uri || seen.has(uri)) continue;
      seen.add(uri);
      const domain = safeDomain(uri);
      citations.push({
        title: chunk.web?.title || domain,
        url: uri,
        domain,
      });
    }

    return {
      answer:
        answer ||
        `Here are the key takeaways regarding "${followUp}" in relation to ${query}.`,
      citations: citations.slice(0, 5),
    };
  } catch (err) {
    console.warn('Gemini follow-up fallback triggered:', err);
    return {
      answer: `Here is a quick overview for "${followUp}": explore the linked reference sources and reader view inside SearLok for complete details.`,
      citations: [],
    };
  }
}
