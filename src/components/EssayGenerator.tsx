import React, { useState } from 'react';
import { GoogleGenAI, Type } from '@google/genai';
import { jsPDF } from 'jspdf';
import { Document, Packer, Paragraph, TextRun } from 'docx';
import { saveAs } from 'file-saver';
import { 
  Sparkles, 
  Globe, 
  FileText, 
  Download, 
  Search, 
  RotateCcw, 
  Info, 
  Layers, 
  Calendar, 
  ChevronRight, 
  Image as ImageIcon, 
  ExternalLink, 
  CheckCircle, 
  BookOpen, 
  AlertCircle,
  TrendingUp,
  BarChart2,
  FileDown
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';

interface EssayData {
  title: string;
  markdown: string;
  infographics: {
    metrics: Array<{ val: string; lbl: string; desc: string }>;
    timeline: Array<{ time: string; event: string; detail: string }>;
    structure: Array<{ title: string; desc: string }>;
    keyInsights: string[];
  };
}

export const EssayGenerator: React.FC = () => {
  const [subject, setSubject] = useState('');
  const [wordLimit, setWordLimit] = useState(500);
  const [tone, setTone] = useState('Academic & Analytical');
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'essay' | 'infographic'>('essay');
  
  // Results
  const [essayResult, setEssayResult] = useState<EssayData | null>(null);
  const [groundingLinks, setGroundingLinks] = useState<Array<{ title: string; uri: string }>>([]);
  
  // Custom AI Image state
  const [aiImageUrl, setAiImageUrl] = useState<string | null>(null);
  const [isGeneratingImage, setIsGeneratingImage] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);

  const handleGenerateEssay = async () => {
    if (!subject.trim()) {
      setError('Please provide a valid research subject or topic.');
      return;
    }

    setIsGenerating(true);
    setEssayResult(null);
    setGroundingLinks([]);
    setAiImageUrl(null);
    setImageError(null);
    setError(null);

    try {
      const apiKey = process.env.API_KEY || '';
      const ai = new GoogleGenAI({ 
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build'
          }
        }
      });

      // System instruction explaining the research context and structure
      const systemInstruction = `You are an elite research analyst and essay generator.
Create a beautiful, master-crafted essay based on the user's prompt.
You MUST output the response strictly matching the requested JSON schema.
The essayMarkdown should be a complete, cohesive, and deeply researched essay of approximately ${wordLimit} words in length.
Include rich subheadings, formatted markdown bolding, lists, and quotes to represent outstanding quality.
Ensure the tone is ${tone}.
Also compile structured data for interactive infographics to accompany the essay:
- 3 to 4 metrics / high-impact stats with brief explanations.
- A chronological or flow timeline containing 3 to 5 steps/phases.
- A core structural breakdown of the topic mapped in 3 main phases or components.
- A set of 3 powerful takeaways or key insights.`;

      const prompt = `Write a comprehensive, professional essay on the subject: "${subject}".
The essay length should match approximately ${wordLimit} words.
Fetch real details, current events, and references from the web.
Focus on accurate facts, objective data, and elegant language.`;

      const response = await ai.models.generateContent({
        model: 'gemini-3.5-flash',
        contents: prompt,
        config: {
          systemInstruction,
          tools: [{ googleSearch: {} }],
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING, description: 'Aggressive and intellectual title for the essay' },
              markdown: { type: Type.STRING, description: 'The complete research essay text in Markdown format' },
              infographics: {
                type: Type.OBJECT,
                properties: {
                  metrics: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        val: { type: Type.STRING, description: 'A metric value or short stat e.g., "78%", "9.8B", "Step 1"' },
                        lbl: { type: Type.STRING, description: 'Brief label of the stat/metric' },
                        desc: { type: Type.STRING, description: 'Detailed definition/explanation of this stat' }
                      },
                      required: ['val', 'lbl', 'desc']
                    }
                  },
                  timeline: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        time: { type: Type.STRING, description: 'Era, date, year or step notation' },
                        event: { type: Type.STRING, description: 'Name of event or milestone' },
                        detail: { type: Type.STRING, description: 'Detailed historical context or description' }
                      },
                      required: ['time', 'event', 'detail']
                    }
                  },
                  structure: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        title: { type: Type.STRING, description: 'Subcomponent title or dimension name' },
                        desc: { type: Type.STRING, description: 'Detailed structural breakdown' }
                      },
                      required: ['title', 'desc']
                    }
                  },
                  keyInsights: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                    description: '3 highest impact takeaways'
                  }
                },
                required: ['metrics', 'timeline', 'structure', 'keyInsights']
              }
            },
            required: ['title', 'markdown', 'infographics']
          }
        }
      });

      if (!response.text) {
        throw new Error('Empirical response stream returned empty text.');
      }

      const parsedData = JSON.parse(response.text.trim()) as EssayData;
      setEssayResult(parsedData);

      // Extract search grounding metadata safely
      const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;
      if (chunks && Array.isArray(chunks)) {
        const links: Array<{ title: string; uri: string }> = [];
        chunks.forEach((chunk) => {
          if (chunk.web?.uri) {
            links.push({
              title: chunk.web.title || 'Web Reference Source',
              uri: chunk.web.uri
            });
          }
        });
        // Deduplicate links
        const uniqueLinks = links.filter((v, i, a) => a.findIndex(t => t.uri === v.uri) === i);
        setGroundingLinks(uniqueLinks);
      }

    } catch (err: any) {
      console.error(err);
      setError(err?.message || 'A network error or API error occurred while generating the essay.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleGenerateCustomImage = async () => {
    if (!subject) return;
    setIsGeneratingImage(true);
    setImageError(null);
    setAiImageUrl(null);

    try {
      const apiKey = process.env.API_KEY || '';
      const ai = new GoogleGenAI({ 
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build'
          }
        }
      });

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: {
          parts: [
            {
              text: `A professional high-concept digital graphic illustration or editorial photo visualizing: "${subject}". Clean atmospheric lighting, symbolic details, dark cinematic background palette, high resolution.`
            }
          ]
        },
        config: {
          imageConfig: {
            aspectRatio: '16:9'
          }
        }
      });

      const candidates = response.candidates?.[0]?.content?.parts;
      let foundBase64 = '';

      if (candidates) {
        for (const part of candidates) {
          if (part.inlineData?.data) {
            foundBase64 = part.inlineData.data;
            break;
          }
        }
      }

      if (foundBase64) {
        setAiImageUrl(`data:image/png;base64,${foundBase64}`);
      } else {
        throw new Error('Image generation succeeded but returned no image bytes.');
      }

    } catch (err: any) {
      console.error('Image Generation Error:', err);
      setImageError('Custom AI image generation is unavailable or requires a higher clearance level key. Using default illustrative fallback.');
    } finally {
      setIsGeneratingImage(false);
    }
  };

  const exportPDF = () => {
    if (!essayResult) return;
    const doc = new jsPDF();
    doc.setFont("helvetica", "bold");
    doc.setFontSize(22);
    doc.text(essayResult.title.toUpperCase(), 15, 20);
    
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(110, 110, 110);
    doc.text(`Subject: ${subject}  |  Words: ~${wordLimit}  |  Tone: ${tone}`, 15, 28);
    doc.line(15, 30, 195, 30);
    
    doc.setFont("helvetica", "normal");
    doc.setFontSize(11);
    doc.setTextColor(40, 40, 40);

    // Clean markdown before writing basic text output
    const cleanContent = essayResult.markdown
      .replace(/[#*`_]/g, '')
      .replace(/\n\s*\n/g, '\n\n');

    const splitText = doc.splitTextToSize(cleanContent, 180);
    
    let y = 38;
    splitText.forEach((line: string) => {
      if (y > 275) {
        doc.addPage();
        y = 20;
      }
      doc.text(line, 15, y);
      y += 6;
    });

    if (groundingLinks.length > 0) {
      if (y > 250) {
        doc.addPage();
        y = 20;
      }
      doc.setFont("helvetica", "bold");
      doc.text("RESEARCH REFERENCES:", 15, y + 10);
      doc.setFont("helvetica", "normal");
      y += 18;
      groundingLinks.forEach((link) => {
        if (y > 275) {
          doc.addPage();
          y = 20;
        }
        doc.text(`- ${link.title}: ${link.uri}`, 15, y);
        y += 6;
      });
    }

    doc.save(`${subject.replace(/\s+/g, '_')}_essay.pdf`);
  };

  const exportWord = async () => {
    if (!essayResult) return;
    try {
      const paragraphs = [
        new Paragraph({
          children: [
            new TextRun({
              text: essayResult.title.toUpperCase(),
              bold: true,
              size: 32,
              font: "Calibri"
            })
          ]
        }),
        new Paragraph({
          children: [
            new TextRun({
              text: `Subject: ${subject} | Length: ${wordLimit} words | Tone: ${tone}\n\n`,
              italics: true,
              size: 20,
              font: "Calibri"
            })
          ]
        })
      ];

      // Add essay text paragraphs split by newline
      essayResult.markdown.split('\n\n').forEach((chunk) => {
        if (chunk.trim()) {
          paragraphs.push(
            new Paragraph({
              children: [
                new TextRun({
                  text: chunk.replace(/[#*`_]/g, '').trim(),
                  size: 24,
                  font: "Calibri"
                })
              ],
              spacing: { after: 150 }
            })
          );
        }
      });

      if (groundingLinks.length > 0) {
        paragraphs.push(
          new Paragraph({
            children: [
              new TextRun({
                text: "\nWeb Grounding References:",
                bold: true,
                size: 24
              })
            ]
          })
        );
        groundingLinks.forEach((link) => {
          paragraphs.push(
            new Paragraph({
              children: [
                new TextRun({
                  text: `• ${link.title} - ${link.uri}`,
                  size: 20
                })
              ]
            })
          );
        });
      }

      const doc = new Document({
        sections: [{
          properties: {},
          children: paragraphs
        }]
      });

      const blob = await Packer.toBlob(doc);
      saveAs(blob, `${subject.replace(/\s+/g, '_')}_essay.docx`);
    } catch (err) {
      console.error(err);
      setError('Could not export Microsoft Word Document. Reverting to structural fallback.');
    }
  };

  const exportMarkdown = () => {
    if (!essayResult) return;
    const blob = new Blob([
      `# ${essayResult.title}\n\n`,
      `*Subject: ${subject} | Length: ~${wordLimit} words | Tone: ${tone}*\n\n`,
      `${essayResult.markdown}\n\n`,
      `## Web Grounding CITATIONS:\n`,
      groundingLinks.map(l => `- [${l.title}](${l.uri})`).join('\n')
    ], { type: 'text/markdown;charset=utf-8' });
    saveAs(blob, `${subject.replace(/\s+/g, '_')}_essay.md`);
  };

  const picsumFallbackUrl = `https://picsum.photos/seed/${encodeURIComponent(subject || 'essay')}/800/400`;

  return (
    <div id="essay-generator-workspace" className="h-full w-full p-6 flex flex-col gap-6 overflow-y-auto bg-[#070b14] relative text-slate-300 custom-scrollbar font-sans select-none">
      
      {/* Page Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-white/5 pb-5">
        <div>
          <div className="text-[10px] font-black text-amber-500 tracking-[0.25em] mb-1 uppercase flex items-center gap-1.5 font-mono">
            <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
            Knowledge Grounding Engine
          </div>
          <h2 className="text-4xl font-black italic text-slate-100 uppercase tracking-tighter">
            Titan <span className="text-indigo-500">Essay Generator</span>
          </h2>
          <p className="text-xs text-slate-400 mt-1 max-w-xl leading-relaxed">
            Generate analytical essays grounded with active web search. Infuses dynamic bento-grids, visual timelines, and custom AI artwork synthesizers in real-time.
          </p>
        </div>
      </div>

      {/* Main Workspace split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start pb-20">
        
        {/* Left config container */}
        <div className="lg:col-span-4 flex flex-col gap-6">
          <div className="bg-[#0a0f1d] border border-white/5 rounded-3xl p-6 flex flex-col gap-5 shadow-xl relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-600/5 blur-[50px] rounded-full pointer-events-none" />
            
            <div className="flex items-center gap-2 border-b border-white/5 pb-3">
              <Sparkles size={16} className="text-indigo-400 animate-pulse" />
              <div className="text-xs font-black uppercase tracking-wider text-slate-200">Essay Configurator</div>
            </div>

            {/* Input Subject */}
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-black uppercase text-slate-400 tracking-wider">Research Subject / Topic</label>
              <div className="relative">
                <input 
                  type="text" 
                  value={subject} 
                  onChange={(e) => setSubject(e.target.value)} 
                  placeholder="e.g. Impact of Quantum Computing on Modern Cryptography" 
                  className="w-full bg-[#05070a] border border-white/10 rounded-xl px-4 py-3 text-xs text-slate-200 focus:outline-none focus:border-indigo-500 transition-all font-semibold shadow-inner pl-10"
                />
                <Search size={14} className="absolute left-3.5 top-3.5 text-slate-500" />
              </div>
            </div>

            {/* Word Limit selections */}
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-black uppercase text-slate-400 tracking-wider">Length (Target Words)</label>
              <div className="grid grid-cols-4 gap-2">
                {[100, 200, 500, 1000].map((num) => (
                  <button
                    key={num}
                    onClick={() => setWordLimit(num)}
                    className={`py-2 text-[10px] font-black rounded-xl transition-all border cursor-pointer ${
                      wordLimit === num 
                        ? 'bg-indigo-600/20 border-indigo-500 text-indigo-300 shadow-md shadow-indigo-950/20' 
                        : 'bg-[#05070a]/50 border-white/5 text-slate-400 hover:text-slate-200 hover:bg-white/5'
                    }`}
                  >
                    {num} Words
                  </button>
                ))}
              </div>
            </div>

            {/* Academic Tone Selection */}
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-black uppercase text-slate-400 tracking-wider">Analytical Tone</label>
              <select
                value={tone}
                onChange={(e) => setTone(e.target.value)}
                className="w-full bg-[#05070a] border border-white/10 rounded-xl px-4 py-3 text-xs text-slate-200 focus:outline-none focus:border-indigo-500 transition-all font-semibold shadow-inner cursor-pointer"
              >
                <option value="Academic & Analytical">Academic & Analytical</option>
                <option value="Executive & Business">Executive & Business</option>
                <option value="Creative & Narrational">Creative & Narrational</option>
                <option value="Persuasive & Legal">Persuasive & Legal</option>
                <option value="Historical & Informative">Historical & Informative</option>
              </select>
            </div>

            {/* Grounding Info Node */}
            <div className="flex gap-2.5 bg-indigo-500/5 border border-indigo-500/10 rounded-2xl p-4 text-[10px] text-indigo-300 leading-relaxed font-semibold">
              <Globe size={18} className="shrink-0 text-indigo-400 animate-spin [animation-duration:8s]" />
              <div>
                <span>Google Search web-grounding is enabled. This triggers live web query crawlers to secure validated metrics and references for the topic.</span>
              </div>
            </div>

            {/* Submit Button */}
            <button
              onClick={handleGenerateEssay}
              disabled={isGenerating || !subject.trim()}
              className="w-full py-4 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white font-black text-xs uppercase tracking-[0.2em] rounded-2xl flex items-center justify-center gap-2.5 transition-all cursor-pointer shadow-lg shadow-indigo-600/10 active:scale-[0.98] border border-indigo-500/20"
            >
              {isGenerating ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-white/20 border-t-white rounded-full animate-spin" />
                  Generating Research...
                </>
              ) : (
                <>
                  <Sparkles size={14} className="text-amber-400" />
                  Compile Intelligent Essay
                </>
              )}
            </button>
          </div>

          {/* Quick info pane */}
          {essayResult && (
            <div className="bg-[#0a0f1d] border border-white/5 rounded-3xl p-6 flex flex-col gap-4 shadow-xl">
              <div className="text-[10px] font-black uppercase text-slate-400 tracking-wider">Document Summary</div>
              <div className="flex flex-col gap-2.5">
                <div className="flex justify-between text-xs font-semibold py-1.5 border-b border-white/5">
                  <span className="text-slate-500">Subject Class</span>
                  <span className="text-slate-300">{subject.length > 25 ? subject.substring(0, 25) + '...' : subject}</span>
                </div>
                <div className="flex justify-between text-xs font-semibold py-1.5 border-b border-white/5">
                  <span className="text-slate-500">Citations cataloged</span>
                  <span className="text-indigo-400 font-bold">{groundingLinks.length} Sources</span>
                </div>
                <div className="flex justify-between text-xs font-semibold py-1.5 border-b border-white/5">
                  <span className="text-slate-500">Infographic layout</span>
                  <span className="text-emerald-400 font-bold">Timeline + Metrics</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right Preview/Workbook Arena */}
        <div className="lg:col-span-8 flex flex-col gap-6">
          
          {/* Work Area when no results */}
          {!essayResult && !isGenerating && (
            <div className="bg-[#0a0f1d] border border-dashed border-white/10 rounded-[2.5rem] p-16 flex flex-col items-center justify-center text-center gap-6 shadow-xl min-h-[400px]">
              <div className="w-16 h-16 rounded-[1.5rem] bg-indigo-600/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400 animate-pulse">
                <FileText size={32} />
              </div>
              <div className="space-y-2 max-w-sm">
                <h3 className="text-lg font-black text-slate-200 uppercase tracking-wide">Ready for drafting</h3>
                <p className="text-xs text-slate-400 leading-relaxed font-medium">
                  Provide a topic on the left to activate full web synthesis, metric compiling, and illustration generation.
                </p>
              </div>
            </div>
          )}

          {/* Skeleton state */}
          {isGenerating && (
            <div className="bg-[#0a0f1d] border border-white/5 rounded-[2.5rem] p-10 flex flex-col gap-6 shadow-xl min-h-[450px]">
              <div className="flex items-center gap-4 animate-pulse">
                <div className="w-12 h-12 rounded-2xl bg-indigo-500/10" />
                <div className="space-y-2">
                  <div className="h-4 w-48 bg-slate-800 rounded-lg" />
                  <div className="h-3 w-32 bg-slate-900 rounded-lg" />
                </div>
              </div>

              <div className="space-y-4 pt-4 animate-pulse">
                <div className="h-[250px] bg-slate-950/50 rounded-2xl border border-white/5 flex items-center justify-center">
                  <span className="text-[10px] uppercase font-black tracking-widest text-slate-600 flex items-center gap-2 animate-bounce">
                    <Search size={14} className="animate-spin text-indigo-400" />
                    Querying live web nodes... Please wait
                  </span>
                </div>
                <div className="h-3 bg-slate-800 rounded-md w-[95%]" />
                <div className="h-3 bg-slate-800 rounded-md w-[90%]" />
                <div className="h-3 bg-slate-800 rounded-md w-[85%]" />
              </div>
            </div>
          )}

          {/* Results Area */}
          {essayResult && (
            <div className="flex flex-col gap-6">
              
              {/* Header Navigation and Actions */}
              <div className="bg-[#0a0f1d] border border-white/5 rounded-[2rem] p-4 flex flex-col sm:flex-row justify-between items-center gap-3 shadow-lg select-none">
                <div className="flex bg-black/40 p-1 rounded-xl border border-white/5 w-full sm:w-auto">
                  <button
                    onClick={() => setActiveTab('essay')}
                    className={`flex-1 sm:flex-none px-6 py-2.5 rounded-lg text-xs font-black uppercase tracking-wider transition-all flex items-center justify-center gap-2 cursor-pointer ${
                      activeTab === 'essay' 
                        ? 'bg-indigo-600 text-white shadow-md shadow-indigo-950/20' 
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <BookOpen size={14} /> Essay Document
                  </button>
                  <button
                    onClick={() => setActiveTab('infographic')}
                    className={`flex-1 sm:flex-none px-6 py-2.5 rounded-lg text-xs font-black uppercase tracking-wider transition-all flex items-center justify-center gap-2 cursor-pointer ${
                      activeTab === 'infographic' 
                        ? 'bg-indigo-600 text-white shadow-md' 
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <BarChart2 size={14} /> Modular Infographic
                  </button>
                </div>

                {/* Exporters */}
                <div className="flex gap-2 w-full sm:w-auto overflow-x-auto min-w-0">
                  <button
                    onClick={exportPDF}
                    title="Export PDF Document"
                    className="flex-1 sm:flex-none px-4 py-2.5 bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 hover:text-white rounded-xl text-[10px] font-black uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <FileDown size={14} className="text-rose-500" /> PDF
                  </button>
                  <button
                    onClick={exportWord}
                    title="Export Word Document"
                    className="flex-1 sm:flex-none px-4 py-2.5 bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 hover:text-white rounded-xl text-[10px] font-black uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <FileDown size={14} className="text-indigo-400" /> Word
                  </button>
                  <button
                    onClick={exportMarkdown}
                    title="Export raw Markdown text"
                    className="flex-1 sm:flex-none px-4 py-2.5 bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 hover:text-white rounded-xl text-[10px] font-black uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <FileDown size={14} className="text-amber-500" /> Markdown
                  </button>
                </div>
              </div>

              {/* TAB CONTENT: ESSAY */}
              {activeTab === 'essay' && (
                <div className="bg-[#0a0f1d] border border-white/5 rounded-[2.5rem] p-8 md:p-10 flex flex-col gap-6 shadow-xl relative overflow-hidden">
                  
                  {/* Subject Image Panel */}
                  <div className="w-full h-64 rounded-3xl bg-slate-950 overflow-hidden border border-white/10 relative shadow-inner group">
                    <img 
                      src={aiImageUrl || picsumFallbackUrl} 
                      alt={subject} 
                      className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                      referrerPolicy="no-referrer"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent" />
                    
                    {/* Image overlay details */}
                    <div className="absolute bottom-5 left-6 right-6 flex justify-between items-end">
                      <div className="space-y-1">
                        <div className="text-[9px] font-black text-amber-500 uppercase tracking-[0.2em] font-mono">Illustrative Banner</div>
                        <h4 className="text-lg font-black text-white italic tracking-tight">{subject}</h4>
                      </div>

                      {/* Custom Generator button inside Image Card */}
                      <button
                        onClick={handleGenerateCustomImage}
                        disabled={isGeneratingImage}
                        className="py-2.5 px-4 bg-black/60 hover:bg-black/90 text-amber-400 hover:text-white border border-amber-500/20 hover:border-amber-500/50 rounded-xl text-[9px] font-black uppercase tracking-wider transition-all flex items-center gap-2 cursor-pointer backdrop-blur shadow-lg disabled:opacity-40"
                      >
                        {isGeneratingImage ? (
                          <>
                            <div className="w-3 h-3 border-2 border-amber-400/20 border-t-amber-400 rounded-full animate-spin" />
                            Synthesizing...
                          </>
                        ) : (
                          <>
                            <ImageIcon size={12} />
                            Generate AI Visual
                          </>
                        )}
                      </button>
                    </div>

                    {/* Image Error Alert */}
                    {imageError && (
                      <div className="absolute top-4 left-4 right-4 bg-rose-950/80 border border-rose-500/20 text-rose-300 text-[9px] font-bold p-2.5 rounded-lg flex items-center gap-2 backdrop-blur">
                        <AlertCircle size={12} />
                        <span>{imageError}</span>
                      </div>
                    )}
                  </div>

                  {/* Title */}
                  <div className="space-y-1.5 border-b border-white/5 pb-4 mt-2">
                    <span className="text-[10px] font-black text-indigo-400 uppercase tracking-widest font-mono">Drafted Treatise</span>
                    <h1 className="text-3xl font-black italic tracking-tight text-white leading-tight">
                      {essayResult.title}
                    </h1>
                  </div>

                  {/* Markdown Content */}
                  <div className="essay-content prose prose-invert max-w-none text-slate-300 text-sm leading-relaxed whitespace-pre-wrap font-sans text-justify select-text">
                    <ReactMarkdown>{essayResult.markdown}</ReactMarkdown>
                  </div>

                  {/* Citations references list */}
                  {groundingLinks.length > 0 && (
                    <div id="sources-node" className="mt-8 pt-6 border-t border-white/5">
                      <div className="text-[10px] font-black text-slate-400 uppercase tracking-wider mb-3 flex items-center gap-1.5">
                        <Globe size={14} className="text-indigo-400" />
                        Web Grounding References & Citations
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {groundingLinks.map((link, idx) => (
                          <a 
                            key={idx} 
                            href={link.uri} 
                            target="_blank" 
                            rel="noopener noreferrer"
                            className="p-3.5 bg-black/40 hover:bg-white/5 border border-white/5 hover:border-indigo-500/30 rounded-xl flex items-center justify-between gap-3 transition-all cursor-pointer group"
                          >
                            <div className="min-w-0 flex-1">
                              <p className="text-[11px] font-black text-slate-300 truncate tracking-wide">{link.title}</p>
                              <p className="text-[9px] text-slate-500 truncate font-mono mt-0.5">{link.uri}</p>
                            </div>
                            <ExternalLink size={12} className="text-slate-500 group-hover:text-indigo-400 shrink-0 transition-colors" />
                          </a>
                        ))}
                      </div>
                    </div>
                  )}

                </div>
              )}

              {/* TAB CONTENT: INFOGRAPHIC */}
              {activeTab === 'infographic' && (
                <div id="infographic-workbench" className="flex flex-col gap-6">
                  
                  {/* Statistical Bento Section */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {essayResult.infographics.metrics.map((metric, idx) => (
                      <div key={idx} className="bg-[#0a0f1d] border border-white/5 rounded-[2rem] p-6 flex flex-col justify-between shadow-lg relative overflow-hidden h-44">
                        <div className="absolute top-0 right-0 w-20 h-20 bg-indigo-500/5 blur-[35px] rounded-full pointer-events-none" />
                        
                        <div className="flex items-center justify-between">
                          <span className="text-[9px] font-black text-indigo-400 uppercase tracking-widest font-mono">Performance Metric {idx + 1}</span>
                          <TrendingUp size={14} className="text-indigo-500/50" />
                        </div>
                        
                        <div className="space-y-1 my-2">
                          <div className="text-3xl font-black italic tracking-tighter text-white font-sans">{metric.val}</div>
                          <div className="text-[11px] font-bold text-slate-300 tracking-wide">{metric.lbl}</div>
                        </div>

                        <p className="text-[10px] text-slate-400 leading-normal line-clamp-2 mt-auto">
                          {metric.desc}
                        </p>
                      </div>
                    ))}
                  </div>

                  {/* Layout split for Chronology Timeline & Process Mapping */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    
                    {/* Chronological Milestone Timeline */}
                    <div className="bg-[#0a0f1d] border border-white/5 rounded-[2rem] p-6 flex flex-col gap-5 shadow-lg">
                      <div className="flex items-center gap-2 border-b border-white/5 pb-3">
                        <Calendar size={14} className="text-amber-500 animate-pulse" />
                        <div className="text-xs font-black uppercase tracking-wider text-slate-200">Milestone Timeline Map</div>
                      </div>

                      <div className="relative border-l border-white/10 pl-6 ml-3 space-y-6">
                        {essayResult.infographics.timeline.map((step, idx) => (
                          <div key={idx} className="relative">
                            
                            {/* Dot icon */}
                            <div className="absolute -left-[31px] top-1 w-2.5 h-2.5 bg-amber-500 rounded-full border-2 border-[#0a0f1d] shadow-[0_0_8px_rgba(245,158,11,0.5)]" />
                            
                            <div className="space-y-1 text-left">
                              <span className="text-[9px] font-bold px-2 py-0.5 rounded bg-amber-500/10 text-amber-500 border border-amber-500/20 font-mono">
                                {step.time}
                              </span>
                              <h5 className="text-[13px] font-mono font-black text-slate-200 tracking-wide mt-1.5">{step.event}</h5>
                              <p className="text-[11px] text-slate-400 leading-relaxed font-semibold">
                                {step.detail}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Structural Breakdown & Insights */}
                    <div className="flex flex-col gap-6">
                      
                      {/* Structure layout */}
                      <div className="bg-[#0a0f1d] border border-white/5 rounded-[2rem] p-6 flex flex-col gap-4 shadow-lg flex-1">
                        <div className="flex items-center gap-2 border-b border-white/5 pb-3">
                          <Layers size={14} className="text-teal-400" />
                          <div className="text-xs font-black uppercase tracking-wider text-slate-200">Structural Assembly Dimensions</div>
                        </div>

                        <div className="space-y-3">
                          {essayResult.infographics.structure.map((item, idx) => (
                            <div key={idx} className="bg-black/30 border border-white/5 hover:border-teal-500/20 rounded-2xl p-4 flex gap-4 items-start transition-all">
                              <div className="w-6 h-6 rounded-lg bg-teal-500/10 border border-teal-500/20 text-teal-400 text-[10px] font-black flex items-center justify-center font-mono">
                                Step {idx + 1}
                              </div>
                              <div className="space-y-1 font-sans text-left">
                                <h6 className="text-xs font-black text-slate-200 tracking-wide">{item.title}</h6>
                                <p className="text-[10px] text-slate-400 leading-relaxed">
                                  {item.desc}
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Takeaways and key insights */}
                      <div className="bg-indigo-600/10 border border-indigo-500/15 rounded-[2rem] p-6 flex flex-col gap-4 shadow-lg min-h-[160px]">
                        <div className="flex items-center gap-2">
                          <Sparkles size={14} className="text-indigo-400" />
                          <div className="text-[10px] font-black uppercase tracking-wider text-indigo-300">Executive Key Takeaways</div>
                        </div>
                        <ul className="space-y-2 text-left">
                          {essayResult.infographics.keyInsights.map((insight, idx) => (
                            <li key={idx} className="text-[11px] font-semibold text-slate-300 leading-relaxed flex items-start gap-2.5">
                              <CheckCircle size={13} className="text-emerald-500 shrink-0 mt-0.5" />
                              <span>{insight}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                    </div>
                  </div>

                </div>
              )}

            </div>
          )}

        </div>

      </div>

    </div>
  );
};
