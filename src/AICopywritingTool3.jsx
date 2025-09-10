import React, { useState } from 'react';
import { Plus, Trash2, Wand2, Eye, Mail, Target, Sparkles } from 'lucide-react';
import Groq from 'groq-sdk';


const groq = new Groq({
  apiKey: process.env.REACT_APP_GROQ_API_KEY,
  dangerouslyAllowBrowser: true
});


const cache = {};

const TONE_OPTIONS = [
  "Professional",
  "Casual",
  "Friendly",
  "Persuasive",
  "Inspirational",
  "Humorous",
  "Urgent",
  "Luxury",
  "Playful",
  "Technical"
];

function getFallbackTemplate(segmentName, offer, tone) {
  const headline = `${offer.toUpperCase()} - ${tone} style`;
  const body = `Hi <NAME>,\n\nHere's a ${tone.toLowerCase()} message about our latest offer: ${offer}.\n\nCheers!`;
  return { headline, body };
}

async function generateContentWithCaching(segmentName, offer, tone) {
  const prompt = `You are an AI copywriting assistant. 
Write in a "${tone}" tone.
Generate a JSON object with this structure:

{
  "headline": "string - catchy marketing headline",
  "body": "string - short marketing email body"
}

No extra commentary, just valid JSON.

Segment: ${segmentName}
Offer: ${offer}`;

  if (cache[prompt]) {
    return cache[prompt];
  }

  try {
    const response = await groq.chat.completions.create({
      model: "llama3-8b-8192",
      messages: [{ role: "user", content: prompt }],
      max_tokens: 300
    });

    let aiMessage = response.choices[0].message.content.trim();

    try {
      const parsed = JSON.parse(aiMessage);
      cache[prompt] = parsed;
      return parsed;
    } catch {
      cache[prompt] = { headline: "AI Output", body: aiMessage };
      return cache[prompt];
    }
  } catch (error) {
    console.error("Groq Error:", error);
    return null;
  }
}

const AICopywritingTool3 = () => {
  const [offer, setOffer] = useState('50% off on Friday');
  const [segments, setSegments] = useState([
    { id: 1, name: 'Focused Gainers', color: 'yellow', tone: 'Professional', headline: '', body: '', generating: false },
    { id: 2, name: 'Mindful Movers', color: 'green', tone: 'Friendly', headline: '', body: '', generating: false }
  ]);
  const [selectedSegment, setSelectedSegment] = useState(null);

  const segmentColors = {
    yellow: 'border-yellow-400 bg-yellow-50',
    green: 'border-green-400 bg-green-50',
    blue: 'border-blue-400 bg-blue-50'
  };

  const addSegment = () => {
    const newId = Math.max(...segments.map(s => s.id), 0) + 1;
    setSegments([
      ...segments,
      { id: newId, name: `Segment ${newId}`, color: 'blue', tone: 'Professional', headline: '', body: '', generating: false }
    ]);
  };

  const removeSegment = (id) => {
    setSegments(segments.filter(s => s.id !== id));
    if (selectedSegment?.id === id) setSelectedSegment(null);
  };

  const updateSegmentName = (id, name) => {
    setSegments(segments.map(s => s.id === id ? { ...s, name } : s));
  };

  const updateSegmentTone = (id, tone) => {
    setSegments(segments.map(s => s.id === id ? { ...s, tone } : s));
  };

  const generateContent = async (segmentId) => {
    setSegments(prev => prev.map(s => s.id === segmentId ? { ...s, generating: true } : s));
    const segment = segments.find(s => s.id === segmentId);

    let aiResult = await generateContentWithCaching(segment.name, offer, segment.tone);
    if (!aiResult) aiResult = getFallbackTemplate(segment.name, offer, segment.tone);

    setSegments(prev =>
      prev.map(s =>
        s.id === segmentId
          ? { ...s, headline: aiResult.headline, body: aiResult.body, generating: false }
          : s
      )
    );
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
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-gradient-to-br from-pink-500 via-purple-500 to-blue-500 p-6">
      <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-4 gap-6">
        
        {/* Offer Input */}
        <div className="bg-white/90 rounded-lg p-6">
          <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
            <Target className="w-5 h-5 text-pink-500" /> Offer
          </h2>
          <textarea
            value={offer}
            onChange={(e) => setOffer(e.target.value)}
            className="w-full p-3 border border-gray-300 rounded-lg resize-none focus:ring-2 focus:ring-pink-500"
            rows="3"
          />
        </div>

        {/* Segments */}
        <div className="bg-white/90 rounded-lg p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-semibold flex items-center gap-2">
              <Target className="w-5 h-5 text-blue-500" /> Segments
            </h2>
            <button onClick={addSegment} className="bg-blue-500 hover:bg-blue-600 text-white p-2 rounded-lg">
              <Plus className="w-4 h-4" />
            </button>
          </div>
          {segments.map((segment) => (
            <div key={segment.id} className={`p-3 border-2 rounded-lg ${segmentColors[segment.color]}`}>
              <div className="flex items-center gap-2 mb-2">
                <input
                  type="text"
                  value={segment.name}
                  onChange={(e) => updateSegmentName(segment.id, e.target.value)}
                  className="flex-1 bg-transparent border-none outline-none font-medium"
                />
                <button onClick={() => removeSegment(segment.id)} className="text-red-500 p-1">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              {/* Tone Dropdown */}
              <div className="mb-2">
                <select
                  value={segment.tone}
                  onChange={(e) => updateSegmentTone(segment.id, e.target.value)}
                  className="w-full border border-gray-300 rounded p-2 text-sm"
                >
                  {TONE_OPTIONS.map((tone) => (
                    <option key={tone} value={tone}>{tone}</option>
                  ))}
                </select>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => generateContent(segment.id)}
                  disabled={segment.generating}
                  className="flex-1 bg-purple-500 hover:bg-purple-600 text-white text-xs py-2 px-3 rounded"
                >
                  {segment.generating ? 'Generating...' : 'Generate AI'}
                </button>
                <button
                  onClick={() => setSelectedSegment(segment)}
                  className="bg-gray-500 hover:bg-gray-600 text-white text-xs py-2 px-3 rounded"
                >
                  <Eye className="w-3 h-3" /> Preview
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* AI Generated Content */}
        <div className="bg-white/90 rounded-lg p-6 col-span-2">
          <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-purple-500" /> AI Generated Content
          </h2>
          {segments.map((segment) => (
            <div key={segment.id} className="border border-gray-200 rounded-lg p-4 mb-4">
              <h3 className="font-medium">{segment.name} ({segment.tone})</h3>
              <p className="text-blue-800 font-semibold">{segment.headline || 'No headline yet'}</p>
              <p className="whitespace-pre-line">{segment.body || 'No content yet'}</p>
            </div>
          ))}
        </div>

        {/* Email Preview */}
        <div className="bg-white/90 rounded-lg p-6">
          <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
            <Mail className="w-5 h-5 text-green-500" /> Email Preview
          </h2>
          {selectedSegment ? (
            <EmailPreview segment={selectedSegment} />
          ) : (
            <p className="text-gray-500">Select a segment to preview the email</p>
          )}
        </div>
      </div>
    </div>
  );
};

export default AICopywritingTool3;
