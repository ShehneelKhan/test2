import React, { useState } from 'react';
import { Plus, Trash2, Eye, Mail, Target, Sparkles } from 'lucide-react';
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
  const prompt = `You are an expert marketing copywriter. 
Write in a "${tone}" tone suitable for a promotional marketing email.
Your goal is to make the reader excited and motivated to take action.
Create output based on segments, using Subject as heading, and Email content.

Rules:
- Make it feel personal and engaging.
- Focus on the value and benefits of the offer: ${offer}.
- End with a strong call-to-action.
- Use persuasive and promotional language.
- Output should not exceed after email ends. (No extra commentary or P.S. line)

Segment: ${segmentName}
Offer: ${offer}`;

  try {
    const response = await groq.chat.completions.create({
      model: "llama3-8b-8192",
      messages: [{ role: "user", content: prompt }],
      max_tokens: 1000
    });

    let aiMessage = response.choices[0].message.content.trim();

    try {
      return JSON.parse(aiMessage);
    } catch {
      return { headline: "AI Output", body: aiMessage };
    }
  } catch (error) {
    console.error("Groq Error:", error);
    return null;
  }
}

const AICopywritingTool4 = () => {
  const [offer, setOffer] = useState('50% off on Friday');
  const [segments, setSegments] = useState([
    { id: 1, name: 'Focused Gainers', color: 'yellow', tone: 'Professional', headline: '', body: '', generating: false },
    { id: 2, name: 'Mindful Movers', color: 'green', tone: 'Friendly', headline: '', body: '', generating: false }
  ]);
  const [selectedSegment, setSelectedSegment] = useState(null);
  const [retryCounts, setRetryCounts] = useState({}); // Track retries per segment

  const segmentColors = {
    yellow: 'border-yellow-400 bg-yellow-50',
    green: 'border-green-400 bg-green-50',
    blue: 'border-blue-400 bg-blue-50'
  };

  const addSegment = () => {
    if (segments.length >= 4) {
      alert("You can only add up to 4 segments.");
      return;
    }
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
    if (selectedSegment?.id === segmentId) {
      const currentRetry = retryCounts[segmentId] || 0;
      if (currentRetry >= 3) {
        alert("Max 3 retries reached for this preview. Resetting preview.");
        setSelectedSegment(null);
        return;
      }
      setRetryCounts(prev => ({ ...prev, [segmentId]: currentRetry + 1 }));
    } else {
      setRetryCounts({});
      setSelectedSegment(null);
    }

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
    <div className="bg-white rounded-lg shadow-lg max-w-md border border-gray-300">
      <div className="bg-gray-100 p-4 border-b">
        <div className="text-sm text-gray-600">From: marketing@company.com</div>
        <div className="text-sm text-gray-600">To: &lt;Customer Email&gt;</div>
        <div className="text-sm text-gray-600 font-semibold">Subject: {segment.headline}</div>
      </div>
      <div className="p-6 text-gray-800">
        <p>Hi &lt;Name&gt;,</p>
        <p className="mt-3 whitespace-pre-line">{segment.body}</p>
        <p className="mt-6">Best regards,<br />The Marketing Team</p>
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
                  onClick={() => {
                    if (selectedSegment?.id !== segment.id) {
                      setRetryCounts({});
                    }
                    setSelectedSegment(segment);
                  }}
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

export default AICopywritingTool4;
