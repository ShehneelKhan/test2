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
  "Funny",
  "Urgent",
  "Luxury",
  "Playful",
  "Technical"
];

const copyToClipboard = (content) => {
  content = content.replace(/AI Output/g, '').replace(/SMS Content/g, '').trim();
  navigator.clipboard.writeText(content)
    .then(() => {
      alert('Content copied to clipboard!');
    })
    .catch((err) => {
      console.error('Failed to copy text: ', err);
    });
};

const downloadPreview = (segmentName, preview) => {
  const content = `${preview.body}`;
  const blob = new Blob([content], { type: "text/plain" });
  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.href = url;
  link.download = `${segmentName.replace(/\s+/g, '_')}_preview.txt`;
  link.click();

  URL.revokeObjectURL(url);
};



function getFallbackTemplate(segmentName, offer, tone) {
  const headline = `${offer.toUpperCase()} - ${tone} style`;
  const body = `Hi <NAME>,\n\nHere's a ${tone.toLowerCase()} message about our latest offer: ${offer}.\n\nCheers!`;
  return { headline, body };
}

async function generateContentWithCaching(segmentName, offer, tone, generateType, attemptNumber) {
  console.log("generateContentWithCaching called with:", { segmentName, offer, tone, generateType, attemptNumber });

  let formatInstructions = "";
  let begin_output_rule = "";
  let type = "";

  if (generateType === "Email") {
    formatInstructions = `Create output with:
  - A subject line that clearly reflects the "${tone}" tone.
  - Engaging email body content that matches the tone.`;
    begin_output_rule = `Begin the output immediately with the subject line (e.g., "Subject: ...").`;
    type = 'email';
  } else if (generateType === "SMS") {
    formatInstructions = `Create output based on segments, it should be a short SMS.`;
    begin_output_rule = `Begin the output immediately.`;
    type = 'SMS';
  }

  // Base prompt
  let prompt = `You are an expert marketing copywriter. 
Write in a "${tone}" tone suitable for a promotional marketing "${type}".
Your goal is to make the reader excited and motivated to take action.

Rules:
- ${begin_output_rule}
- Do not include any introductions, explanations, or phrases like "Here is your output" or "Sure, here it is".
- Make it feel personal and engaging.
- Focus on the value and benefits of the offer: ${offer}.
- End with a strong call-to-action.
- Use persuasive and promotional language.
- Output should end naturally after the main content, with no extra commentary, notes, or closing markers.

Segment: ${segmentName}
Offer: ${offer}

${formatInstructions}`;

  // Evolving instructions based on attempt number
  if (attemptNumber === 2) {
    prompt += `\n\nTry again with more meaningful, focus on tone in (Subject and Content), and business.`;
  } else if (attemptNumber === 3) {
    prompt += `\n\nTry again with more meaningful, focus on tone in (Subject and Content), and business and provide me best out of past 2 output and create more powerful the 3rd final version.`;
  }

  console.log("Prompt being sent:", prompt);
  console.log("#################################");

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


const AICopywritingTool5 = () => {
  const [offer, setOffer] = useState('50% off on Friday');
  const [segments, setSegments] = useState([
    { id: 1, name: 'Focused Gainers', color: 'yellow', tone: 'Professional', headline: '', body: '', generating: false, previews: [], generateType: "Email", attempts: 0 },
    { id: 2, name: 'Mindful Movers', color: 'green', tone: 'Friendly', headline: '', body: '', generating: false, previews: [], generateType: "Email", attempts: 0 }
  ]);
  const [selectedSegment, setSelectedSegment] = useState(null);

  const segmentColors = {
    yellow: 'border-yellow-400 bg-yellow-50',
    green: 'border-green-400 bg-green-50',
    blue: 'border-blue-400 bg-blue-50'
  };

  const addSegment = () => {
      if (segments.length >= 4) {
        alert("You can only have up to 4 segments.");
        return;
  }
    const newId = Math.max(...segments.map(s => s.id), 0) + 1;
    setSegments([
      ...segments,
      { id: newId, name: `Segment ${newId}`, color: 'blue', tone: 'Professional', headline: '', body: '', generating: false, previews: [], generateType: "Email" }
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
  setSegments(prev => 
    prev.map(s => s.id === segmentId ? { ...s, generating: true, attempts: (s.attempts || 0) + 1 } : s)
  );

  const segment = segments.find(s => s.id === segmentId);
  const attemptNumber = (segment.attempts || 0) + 1; // attempts will increment right before call

  console.log(`Generating for segment ${segmentId}, Attempt: ${attemptNumber}`, segment);
  console.log("#################################")
 
  let aiResult = await generateContentWithCaching(
    segment.name, 
    offer, 
    segment.tone, 
    segment.generateType, 
    attemptNumber
  );

  if (!aiResult) {
    aiResult = getFallbackTemplate(segment.name, offer, segment.tone);
  }
  if (typeof aiResult === "string") {
    aiResult = { headline: "SMS Content", body: aiResult };
  }
  if (!aiResult.headline && !aiResult.body) {
    aiResult = getFallbackTemplate(segment.name, offer, segment.tone);
  }

  setSegments(prev =>
    prev.map(s =>
      s.id === segmentId
        ? { ...s, headline: aiResult.headline, body: aiResult.body, generating: false }
        : s
    )
  );
};


const addPreview = (segmentId) => {
  setSegments(prevSegments => {
    const updatedSegments = prevSegments.map(s => {
      if (s.id === segmentId) {
        const newPreviews = [...(s.previews || [])];
        const newPreview = { headline: s.headline, body: s.body };

        if (s.headline && s.body) {
          if (newPreviews.length >= 3) {
            alert("You can only have up to 3 previews for each segment.");
            return s;
          }
          newPreviews.push(newPreview);
        }
        return { ...s, previews: newPreviews };
      }
      return { ...s, previews: [] };
    });

    // Set the selected segment right after updating
    const selected = updatedSegments.find(s => s.id === segmentId);
    setSelectedSegment(selected);

    return updatedSegments;
  });
};


  const EmailPreview = ({ segment }) => (
    <div className="bg-white rounded-lg shadow-lg max-w-full">
      <div className="bg-gradient-to-r from-blue-500 to-purple-600 p-4 text-white rounded-t-lg">
        <h3 className="font-semibold">Email Preview - {segment.name}</h3>
      </div>
      <div className="p-4">
        {/* <div className="mb-4">
          <div className="text-xs text-gray-500 mb-1">Subject:</div>
          <div className="font-semibold text-gray-800">{segment.headline}</div>
        </div> */}
        <div className="border-l-4 border-blue-500 pl-3">
          <div className="text-sm text-gray-700 whitespace-pre-line">{segment.body}</div>
        </div>
        <div className="flex justify-center gap-6 mt-6">
            {/* Copy Button */}
            <button
              onClick={() => copyToClipboard(`${segment.headline}\n\n${segment.body}`)}
              className="bg-green-500 hover:bg-green-600 text-white text-sm py-2 px-5 rounded-lg shadow-md transition-transform transform hover:scale-105 w-32">
              Copy
            </button>

            {/* Download Button */}
            <button
              onClick={() => downloadPreview(segment.name, segment)}
              className="bg-blue-500 hover:bg-blue-600 text-white text-sm py-2 px-5 rounded-lg shadow-md transition-transform transform hover:scale-105 w-32">
              Download
            </button>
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
            <div
              key={segment.id}
              className={`p-3 border-2 rounded-lg ${segmentColors[segment.color]} mb-4`} // Added mb-4 for spacing between segment boxes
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
                  className="text-red-500 p-1"
                >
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
                    <option key={tone} value={tone}>
                      {tone}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center space-x-2 mb-3"> {/* Added mb-3 for spacing above buttons */}
                <label htmlFor="generateType" className="text-sm font-medium">Generate:</label>
                <select
                  id="generateType"
                  value={segment.generateType}
                  onChange={(e) => {
                    const value = e.target.value;
                    console.log(`Changing segment ${segment.id} generateType to:`, value);
                    setSegments((prev) =>
                      prev.map((s) =>
                        s.id === segment.id ? { ...s, generateType: value } : s
                      )
                    );
                  }}
                  className="border rounded px-2 py-1 text-sm font-normal"
                >
                  <option value="Email">Email</option>
                  <option value="SMS">SMS</option>
                </select>
              </div>

              {/* Buttons */}
              <div className="flex gap-2 mt-3"> {/* Added mt-3 for space above buttons */}
                <button
                  onClick={() => generateContent(segment.id)}
                  disabled={segment.generating}
                  className="flex-1 bg-purple-500 hover:bg-purple-600 text-white text-xs py-2 px-3 rounded"
                >
                  {segment.generating ? 'Generating...' : 'Generate AI'}
                </button>
                <button
                  onClick={() => {
                    addPreview(segment.id);
                    setSelectedSegment(segments.find((s) => s.id === segment.id));
                  }}
                  className="flex-1 flex items-center justify-center gap-1 bg-gray-500 hover:bg-gray-600 text-white text-xs py-2 px-3 rounded"
                >
                  <Eye className="w-4 h-4" />
                  Preview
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
        <div className="bg-white/90 rounded-lg p-6 lg:col-span-4">
          <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
            <Mail className="w-5 h-5 text-green-500" /> Email Preview
          </h2>
          {selectedSegment ? (
            selectedSegment.previews.length > 0 ? (
              selectedSegment.previews.map((preview, idx) => (
                <div key={idx} className="mb-4">
                  <EmailPreview segment={{ ...selectedSegment, ...preview }} />
                </div>
              ))
            ) : (
              <p className="text-gray-500">No previews yet for this segment</p>
            )
          ) : (
            <p className="text-gray-500">Select a segment to preview the email</p>
          )}
        </div>
      </div>
    </div>
  );
};

export default AICopywritingTool5;
