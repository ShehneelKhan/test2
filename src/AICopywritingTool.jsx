import React, { useState } from 'react';
import { Plus, Trash2, Wand2, Eye, Mail, Target, Sparkles } from 'lucide-react';
import OpenAI from "openai";

// ✅ Setup OpenAI Client
const openai = new OpenAI({
  apiKey: process.env.REACT_APP_OPENAI_API_KEY,
  dangerouslyAllowBrowser: true // required for client-side usage
});

// ✅ Cache object to store generated results
const cache = {};

// ✅ Fallback template generator
function getFallbackTemplate(segmentName, offer) {
  const contentTemplates = {
    'Focused Gainers': {
      headlines: [
        `${offer.toUpperCase()}! CRUSH YOUR WEEKEND`,
        `POWER UP: ${offer} - Limited Time`,
        `UNLEASH YOUR POTENTIAL: ${offer}`,
        `GAME CHANGER: ${offer} This Friday Only`
      ],
      bodies: [
        `Hey <NAME>,\n\nYou heard it here first.\n\n${offer}.\n\nSame power, half the cost.\n\nNothing feels quite as good.\n\nBoom.`,
        `<NAME>, ready to dominate?\n\n${offer} is here.\n\nTime to level up your game.\n\nNo excuses, just results.\n\nLet's go.`,
        `What's up <NAME>?\n\nBig news: ${offer}.\n\nYour competition won't see this coming.\n\nGrab it before it's gone.`
      ]
    },
    'Mindful Movers': {
      headlines: [
        `${offer} this Friday, a little good news gift from us`,
        `Inner Peace Meets Great Deals: ${offer}`,
        `Breathe Easy: ${offer} Available Now`,
        `Find Your Balance: ${offer} Special`
      ],
      bodies: [
        `Well hello there <NAME>,\n\nNothing like half off some inner peace.\n\nWe got you. ${offer}.\n\nAnd the best news is it's all day Friday, so wherever you can get to it, the deal is waiting.\n\nSomething for the journey.\n\nHave a great day.`,
        `Dear <NAME>,\n\nA moment of calm in your busy day.\n\n${offer} - just for you.\n\nTake time to breathe, move, and be present.\n\nNamaste.`,
        `Hi <NAME>,\n\nSlow down, we have good news.\n\n${offer} is waiting for you.\n\nPerfect time for some self-care.\n\nPeace and wellness.`
      ]
    }
  };

  const defaultTemplate = {
    headlines: [
      `${offer.toUpperCase()}! DON'T MISS OUT`,
      `Special Deal: ${offer}`,
      `Limited Time: ${offer}`,
      `Exclusive Offer: ${offer}`
    ],
    bodies: [
      `Hi <NAME>,\n\nGreat news coming your way!\n\n${offer}\n\nThis is your chance to save big.\n\nDon't wait - offer ends soon!\n\nCheers!`
    ]
  };

  const template = contentTemplates[segmentName] || defaultTemplate;
  return {
    headlines: [template.headlines[Math.floor(Math.random() * template.headlines.length)]],
    body: template.bodies[Math.floor(Math.random() * template.bodies.length)]
  };
}

// ✅ OpenAI content generator with caching
async function generateContentWithCaching(segmentName, offer) {
  const cacheKey = `${segmentName}::${offer}`;
  if (cache[cacheKey]) return cache[cacheKey];

  try {
    const prompt = `
      Act as a professional email copywriter.
      Audience: ${segmentName}
      Offer: ${offer}
      Return JSON: {"headlines": ["...","...","..."], "body": "..."}
      Headlines: ≤60 chars each, 3 unique.
      Body: 150-200 words, tone matched to audience.
    `;

    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [{ role: "system", content: prompt }],
      temperature: 0.8
    });

    const text = completion.choices[0].message.content;
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error("No JSON found in response");

    const result = JSON.parse(jsonMatch[0]);
    cache[cacheKey] = result;
    return result;

  } catch (error) {
    console.error("OpenAI Error:", error);
    return null;
  }
}

const AICopywritingTool = () => {
  const [offer, setOffer] = useState('50% off on Friday');
  const [segments, setSegments] = useState([
    { id: 1, name: 'Focused Gainers', color: 'yellow', headline: '', body: '', generating: false },
    { id: 2, name: 'Mindful Movers', color: 'green', headline: '', body: '', generating: false }
  ]);
  const [selectedSegment, setSelectedSegment] = useState(null);

  const segmentColors = {
    yellow: 'border-yellow-400 bg-yellow-50',
    green: 'border-green-400 bg-green-50',
    blue: 'border-blue-400 bg-blue-50',
    purple: 'border-purple-400 bg-purple-50',
    pink: 'border-pink-400 bg-pink-50',
    orange: 'border-orange-400 bg-orange-50'
  };

  const availableColors = ['yellow', 'green', 'blue', 'purple', 'pink', 'orange'];

  const addSegment = () => {
    const newId = Math.max(...segments.map(s => s.id), 0) + 1;
    const usedColors = segments.map(s => s.color);
    const availableColor = availableColors.find(color => !usedColors.includes(color)) || 'blue';
    setSegments([...segments, { id: newId, name: `Segment ${newId}`, color: availableColor, headline: '', body: '', generating: false }]);
  };

  const removeSegment = (id) => {
    setSegments(segments.filter(s => s.id !== id));
    if (selectedSegment?.id === id) {
      setSelectedSegment(null);
    }
  };

  const updateSegmentName = (id, name) => {
    setSegments(segments.map(s => s.id === id ? { ...s, name } : s));
  };

  const generateContent = async (segmentId) => {
    setSegments(segments.map(s => s.id === segmentId ? { ...s, generating: true } : s));
    const segment = segments.find(s => s.id === segmentId);

    let aiResult = await generateContentWithCaching(segment.name, offer);
    if (!aiResult) aiResult = getFallbackTemplate(segment.name, offer);

    setSegments(segments.map(s => 
      s.id === segmentId ? { 
        ...s, 
        headline: aiResult.headlines ? aiResult.headlines[0] : aiResult.headline,
        body: aiResult.body,
        generating: false 
      } : s
    ));
  };

  const EmailPreview = ({ segment }) => (
    <div className="bg-white rounded-lg shadow-lg max-w-md">
      <div className="bg-gradient-to-r from-blue-500 to-purple-600 p-4 text-white rounded-t-lg">
        <h3 className="font-semibold">Email Preview - {segment.name}</h3>
      </div>
      <div className="p-4">
        <div className="mb-4">
          <div className="text-xs text-gray-500 mb-1">Subject:</div>
          <div className="font-semibold text-gray-800">{segment.headline}</div>
        </div>
        <div className="border-l-4 border-blue-500 pl-3">
          <div className="text-sm text-gray-700 whitespace-pre-line">{segment.body}</div>
        </div>
        <div className="mt-4 pt-3 border-t border-gray-200">
          <button className="w-full bg-red-500 hover:bg-red-600 text-white py-2 px-4 rounded font-semibold transition-colors">
            Download Priority now
          </button>
        </div>
      </div>
    </div>
  );

return (
    <div className="min-h-screen bg-gradient-to-br from-pink-500 via-purple-500 to-blue-500 p-6">
      <div className="max-w-7xl mx-auto">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-white mb-4 flex items-center gap-3">
            <Sparkles className="w-8 h-8" />
            AI Copywriting Studio
          </h1>
          <div className="bg-yellow-100 border-l-4 border-yellow-500 p-4 rounded">
            <div className="flex items-start">
              <div className="ml-3">
                <p className="text-sm text-yellow-800">
                  <strong>OpenAI Integration Ready!</strong> This demo uses template fallbacks. 
                  To enable real OpenAI GPT-4 generation, add your API key to <code className="bg-yellow-200 px-1 rounded">REACT_APP_OPENAI_API_KEY</code> environment variable.
                </p>
              </div>
            </div>
          </div>
        </div>
        
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Column 1: Offer Input */}
          <div className="bg-white/90 backdrop-blur rounded-lg p-6">
            <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
              <Target className="w-5 h-5 text-pink-500" />
              Offer
            </h2>
            <textarea
              value={offer}
              onChange={(e) => setOffer(e.target.value)}
              className="w-full p-3 border border-gray-300 rounded-lg resize-none focus:ring-2 focus:ring-pink-500 focus:border-transparent"
              rows="3"
              placeholder="Enter your offer..."
            />
            <div className="mt-4 p-3 bg-pink-50 rounded-lg">
              <div className="text-sm font-medium text-pink-800 mb-1">Preview:</div>
              <div className="text-pink-700">{offer}</div>
            </div>
          </div>

          {/* Column 2: Segments */}
          <div className="bg-white/90 backdrop-blur rounded-lg p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-semibold flex items-center gap-2">
                <Target className="w-5 h-5 text-blue-500" />
                Segments
              </h2>
              <button
                onClick={addSegment}
                className="bg-blue-500 hover:bg-blue-600 text-white p-2 rounded-lg transition-colors"
                title="Add Segment"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
            
            <div className="space-y-3">
              {segments.map((segment) => (
                <div
                  key={segment.id}
                  className={`p-3 border-2 rounded-lg ${segmentColors[segment.color]}`}
                >
                  <div className="flex items-center gap-2 mb-2">
                    <input
                      type="text"
                      value={segment.name}
                      onChange={(e) => updateSegmentName(segment.id, e.target.value)}
                      className="flex-1 bg-transparent border-none outline-none font-medium"
                    />
                    <button
                      onClick={() => removeSegment(segment.id)}
                      className="text-red-500 hover:text-red-700 p-1"
                      title="Remove Segment"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => generateContent(segment.id)}
                      disabled={segment.generating}
                      className="flex-1 bg-purple-500 hover:bg-purple-600 disabled:bg-gray-400 text-white text-xs py-2 px-3 rounded flex items-center justify-center gap-1 transition-colors"
                    >
                      {segment.generating ? (
                        <>
                          <div className="animate-spin rounded-full h-3 w-3 border-b-2 border-white"></div>
                          <span>Generating...</span>
                        </>
                      ) : (
                        <>
                          <Wand2 className="w-3 h-3" />
                          <span>Generate AI</span>
                        </>
                      )}
                    </button>
                    <button
                      onClick={() => setSelectedSegment(segment)}
                      className="bg-gray-500 hover:bg-gray-600 text-white text-xs py-2 px-3 rounded flex items-center gap-1 transition-colors"
                    >
                      <Eye className="w-3 h-3" />
                      <span>Preview</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Column 3: AI Generated Content */}
          <div className="bg-white/90 backdrop-blur rounded-lg p-6">
            <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
              <Wand2 className="w-5 h-5 text-purple-500" />
              AI Generated Content
            </h2>
            
            <div className="space-y-4">
              {segments.map((segment) => (
                <div key={segment.id} className="border border-gray-200 rounded-lg p-4">
                  <div className="flex items-center gap-2 mb-3">
                    <div className={`w-3 h-3 rounded-full bg-${segment.color}-400`}></div>
                    <span className="font-medium text-sm">{segment.name}</span>
                  </div>
                  
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">Headline</label>
                      <div className="bg-blue-50 p-2 rounded text-sm">
                        {segment.headline || 'Generate content to see headline'}
                      </div>
                    </div>
                    
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">Email Body Copy</label>
                      <div className="bg-blue-50 p-2 rounded text-sm h-24 overflow-y-auto whitespace-pre-line">
                        {segment.body || 'Generate content to see email body'}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Column 4: Email Preview */}
          <div className="bg-white/90 backdrop-blur rounded-lg p-6">
            <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
              <Mail className="w-5 h-5 text-green-500" />
              Email Preview
            </h2>
            
            {selectedSegment ? (
              <EmailPreview segment={selectedSegment} />
            ) : (
              <div className="text-center text-gray-500 py-8">
                <Mail className="w-12 h-12 mx-auto mb-3 opacity-50" />
                <p>Select a segment to preview the email</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default AICopywritingTool;
