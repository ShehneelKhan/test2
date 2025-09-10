import React, { useState } from 'react';
import { Plus, Trash2, Eye, Mail, Target, Sparkles } from 'lucide-react';
import Groq from 'groq-sdk';

const groq = new Groq({
  apiKey: process.env.REACT_APP_GROQ_API_KEY,
  dangerouslyAllowBrowser: true
});


const TONE_OPTIONS = [
  "Professional", "Casual", "Friendly", "Persuasive",
  "Inspirational", "Funny", "Urgent", "Luxury", "Playful", "Technical"
];

const copyToClipboard = (content) => {
  content = content.replace(/AI Output/g, '').replace(/SMS Content/g, '').trim();
  navigator.clipboard.writeText(content).then(() => {
    alert('Content copied to clipboard!');
  });
};

const downloadPreview = (segmentName, preview, type) => {
  const content = `${preview.body}`;
  const blob = new Blob([content], { type: "text/plain" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${segmentName.replace(/\s+/g, '_')}_${type}_preview.txt`;
  link.click();
  URL.revokeObjectURL(url);
};

// Utility cleaner function
const cleanAIResponse = (text) => {
  if (!text) return text;
  
  // If "Subject:" exists, remove everything before it
  const subjectIndex = text.indexOf("Subject:");
  if (subjectIndex !== -1) {
    return text.slice(subjectIndex).trim();
  }
  
  return text.trim(); // fallback: just trim spaces
};


function getFallbackTemplate(offer, tone, type) {
  if (type === "Email") {
    return {
      headline: `${offer.toUpperCase()} - ${tone} Email`,
      body: `Subject: Exclusive ${offer} Offer!\n\nHi <NAME>,\n\nHere's a ${tone.toLowerCase()} email about our latest offer: ${offer}.\n\nCheers!`
    };
  }
  return {
    headline: "SMS Content",
    body: `Hi <NAME>, ${offer} just for you! Hurry, don't miss this ${tone.toLowerCase()} deal.`
  };
}

async function generateContentWithCaching(segmentName, offer, tone, type, attemptNumber, vertical) {
  let formatInstructions = "";
  let begin_output_rule = "";

  if (type === "Email") {
    formatInstructions = `Create output with:
  - A subject line that clearly reflects the "${tone}" tone.
  - Engaging email body content that matches the tone.`;
    begin_output_rule = `Begin the output immediately with the subject line (e.g., "Subject: ...").`;
  } else {
    formatInstructions = `Create output based on segments, it should be a short SMS.`;
    begin_output_rule = `Begin the output immediately.`;
  }

  let prompt = `You are an expert marketing copywriter.
Write in a "${tone}" tone suitable for a promotional marketing "${type}" for the "${vertical}" vertical.

Rules:
- ${begin_output_rule}
- Do not include introductions, explanations, or phrases like "Here is your output".
- Focus on the value and benefits of the offer: ${offer}.
- End with a strong call-to-action.

Segment: ${segmentName}
Offer: ${offer}

${formatInstructions}

⚠️ IMPORTANT: Only output the final ${type} copy.
Do not add explanations, notes, or analysis after the ${type}.`;

  if (attemptNumber === 2) {
    prompt += `\n\nTry again with stronger emphasis on ${tone} tone.`;
  } else if (attemptNumber === 3) {
    prompt += `\n\nBest of 3 attempts, make this the most compelling version.`;
  }

  console.log("Prompt being sent:\n", prompt);

  try {
    const response = await groq.chat.completions.create({
      model: "llama3-8b-8192",
      messages: [{ role: "user", content: prompt }],
      max_tokens: 600
    });

    let aiMessage = response.choices[0].message.content.trim();

    return { headline: type === "SMS" ? "SMS Content" : "AI Output", body: aiMessage };
  } catch (error) {
    console.error("Groq Error:", error);
    return null;
  }
}


const AICopywritingTool6 = ({ setIsAuthenticated }) => {
    const handleLogout = () => {
    localStorage.removeItem("isAuthenticated"); // clear persistence
    setIsAuthenticated(false); // properly uses the prop passed from App.js
    };
  const [offer, setOffer] = useState('50% off on Friday');
  const [vertical, setVertical] = useState('Gym');  // ✅ new state
  const [segments, setSegments] = useState([
    {
      id: 1, name: 'Segment 1', color: 'orange', tone: 'Professional',
      email: { headline: '', body: '', generating: false, previews: [], attempts: 0 },
      sms: { headline: '', body: '', generating: false, previews: [], attempts: 0 }
    },
    // {
    //   id: 2, name: 'Mindful Movers', color: 'green', tone: 'Professional',
    //   email: { headline: '', body: '', generating: false, previews: [], attempts: 0 },
    //   sms: { headline: '', body: '', generating: false, previews: [], attempts: 0 }
    // },

  ]);
  const [selectedSegment, setSelectedSegment] = useState(null);

  const segmentColors = {
    yellow: 'border-yellow-400 bg-yellow-50',
    green: 'border-green-400 bg-green-50',
    blue: 'border-blue-400 bg-blue-50',
    orange: 'border-orange-200'
  };

  const addSegment = () => {
    if (segments.length >= 4) {
      alert("You can only have up to 4 segments.");
      return;
    }
    const newId = Math.max(...segments.map(s => s.id), 0) + 1;
    setSegments([
      ...segments,
      {
        id: newId, name: `Segment ${newId}`, color: 'orange', tone: 'Professional',
        email: { headline: '', body: '', generating: false, previews: [], attempts: 0 },
        sms: { headline: '', body: '', generating: false, previews: [], attempts: 0 }
      }
    ]);
  };

  const removeSegment = (id) => {
    setSegments(segments.filter(s => s.id !== id));
    if (selectedSegment?.id === id) setSelectedSegment(null);
  };

  const updateSegmentTone = (id, tone) => {
    setSegments(prev => prev.map(s => s.id === id ? { ...s, tone } : s));
  };

  const generateContent = async (segmentId, type) => {
    setSegments(prev =>
      prev.map(s =>
        s.id === segmentId
          ? {
              ...s,
              [type.toLowerCase()]: {
                ...s[type.toLowerCase()],
                generating: true,
                attempts: s[type.toLowerCase()].attempts + 1
              }
            }
          : s
      )
    );

    const segment = segments.find(s => s.id === segmentId);
    const attemptNumber = segment[type.toLowerCase()].attempts + 1;

    let aiResult = await generateContentWithCaching(
      segment.name,
      offer,
      segment.tone,
      type,
      attemptNumber,
      vertical
    );

    if (!aiResult) aiResult = getFallbackTemplate(offer, segment.tone, type);

    setSegments(prev =>
      prev.map(s =>
        s.id === segmentId
          ? {
              ...s,
              [type.toLowerCase()]: {
                ...s[type.toLowerCase()],
                headline: cleanAIResponse(aiResult.headline),
                body: cleanAIResponse(aiResult.body),
                generating: false
              }
            }
          : s
      )
    );
  };

  const addPreview = (segmentId, type) => {
    setSegments(prev => {
      const next = prev.map(s => {
        if (s.id !== segmentId) return s;
        const key = type.toLowerCase();
        const t = s[key];

        if (!t.headline || !t.body) return s;

        const isDuplicate = t.previews.some(
          p => p.body === t.body && p.headline === t.headline
        );
        if (isDuplicate) return s;

        if (t.previews.length >= 3) {
          alert(`You can only have up to 3 ${type} previews.`);
          return s;
        }

        return {
          ...s,
          [key]: {
            ...t,
            previews: [...t.previews, { headline: t.headline, body: t.body }]
          }
        };
      });

      const updated = next.find(s => s.id === segmentId);
      setSelectedSegment(updated);
      return next;
    });
  };

  const PreviewBox = ({ segment, type, preview }) => (
    <div className="bg-white rounded-lg shadow-lg">
      <div className="bg-orange-500 p-3 text-white rounded-t-lg">
        <h3 className="font-semibold">{type} Preview</h3>
      </div>
      <div className="p-4">
        <div className="border-l-4 border-blue-500 pl-3">
          <div className="text-sm text-gray-700 whitespace-pre-line">{preview.body}</div>
        </div>
        <div className="flex justify-center gap-6 mt-6">
          <button
            onClick={() => copyToClipboard(`${preview.headline}\n\n${preview.body}`)}
            className="bg-green-500 hover:bg-green-600 text-white text-sm py-2 px-5 rounded-lg shadow-md">
            Copy
          </button>
          <button
            onClick={() => downloadPreview(segment.name, preview, type)}
            className="bg-blue-500 hover:bg-blue-600 text-white text-sm py-2 px-5 rounded-lg shadow-md">
            Download
          </button>
        </div>
      </div>
    </div>
  );
  

  return (
        <div className="min-h-screen p-6" style={{ backgroundColor: '#000000ff' }}>
    
        <div className="flex justify-end">
        <button
            onClick={handleLogout}
            className="bg-red-500 hover:bg-red-700 text-white px-4 py-2 rounded-lg shadow-md mb-4"
        >
            Logout
        </button>
        </div>

      
      <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-4 gap-6">
        
        {/* Offer */}
        <div className="bg-white rounded-lg p-6 relative">
        <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
            <Target className="w-5 h-5 text-orange-500" /> Offer
        </h2>
        <textarea
            value={offer}
            onChange={(e) => setOffer(e.target.value)}
            className="w-full p-3 border border-orange-300 rounded-lg resize-none focus:ring-orange focus:ring-orange-500"
            rows="3"
        />

        <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
            <Target className="w-5 h-5 text-orange-500" /> Vertical
        </h2>
<div className="relative">
  <select
    value={vertical}
    onChange={(e) => setVertical(e.target.value)}
    className="w-full px-4 py-2 border border-orange-300 rounded-lg focus:ring-orange focus:ring-orange-500 bg-white text-sm"
  >
    <option value="">Select a Vertical</option>
    {[
      "Supermarkets & Grocery",
      "Fashion & Apparel",
      "Online Retail / E-commerce",
      "Electronics & Appliances",
      "Home & Furniture",
      "Banking",
      "Insurance",
      "Investment & Wealth Management",
      "Fintech",
      "Accounting & Tax Services",
      "Hospitals & NHS Trusts",
      "Private Clinics & Healthcare Providers",
      "Pharmaceutical Companies",
      "Medical Equipment & Supplies",
      "Health Insurance",
      "Software & SaaS",
      "IT Services & Consulting",
      "E-commerce Platforms & Marketplaces",
      "Artificial Intelligence & Machine Learning",
      "Cybersecurity",
      "Mobile Operators",
      "Broadband & Internet Providers",
      "Satellite & TV Providers",
      "Network Infrastructure & Equipment",
      "Oil & Gas",
      "Renewable Energy",
      "Electricity & Gas Providers",
      "Water & Waste Management",
      "Property Development",
      "Construction & Infrastructure",
      "Real Estate Agencies",
      "Property Management & Facilities Services",
      "Airlines",
      "Rail Operators",
      "Shipping & Freight",
      "Courier & Delivery Services",
      "Public Transport",
      "Hotels & Resorts",
      "Restaurants & Cafés",
      "Pubs & Bars",
      "Entertainment & Tourism",
      "Fitness & Wellness",
      "Newspapers & Magazines",
      "Broadcasting (TV & Radio)",
      "Digital Media & Streaming",
      "Advertising & Marketing",
      "Publishing & Printing",
      "Vehicle Manufacturers",
      "Dealerships & Sales",
      "Automotive Parts & Services",
      "Electric & Autonomous Vehicles",
      "Legal Services",
      "Consulting & Advisory",
      "Recruitment & HR Services",
      "Marketing & Advertising",
      "Audit & Accounting",
      "Universities & Colleges",
      "Private Schools & Academies",
      "Online Learning Platforms",
      "Vocational & Technical Training",
      "Farming & Crop Production",
      "Livestock & Dairy",
      "Food Processing & Packaging",
      "Agrochemicals & Fertilizers",
      "Industrial Equipment & Machinery",
      "Chemicals & Materials",
      "Automotive & Aerospace Manufacturing",
      "Electronics & Consumer Goods",
    ].map((option, index) => (
      <option key={index} value={option}>
        {option}
      </option>
    ))}
  </select>
</div>

        </div>

        

        {/* Segments */}
        <div className="bg-white rounded-lg p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-semibold flex items-center gap-2">
              Segments
            </h2>
            <button onClick={addSegment} className="bg-orange-500 hover:bg-orange-700 text-white p-2 rounded-lg">
              <Plus className="w-4 h-4" />
            </button>
          </div>

          {segments.map(segment => (
            <div key={segment.id} className={`p-3 border-2 rounded-lg ${segmentColors[segment.color]} mb-4`}>
              <div className="flex items-center gap-2 mb-2">
                <input
                  type="text"
                  value={segment.name}
                  onChange={(e) =>
                    setSegments(prev => prev.map(s => s.id === segment.id ? { ...s, name: e.target.value } : s))
                  }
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
                  {TONE_OPTIONS.map(tone => (
                    <option key={tone} value={tone}>{tone}</option>
                  ))}
                </select>
              </div>

              {/* Separate Buttons */}
              <div className="flex gap-2">
                <button
                  onClick={() => generateContent(segment.id, "Email")}
                  disabled={segment.email.generating}
                  className="flex-1 bg-orange-500 hover:bg-orange-700 text-white text-xs py-2 px-3 rounded"
                >
                  {segment.email.generating ? 'Generating Email...' : 'Generate Email'}
                </button>
                <button
                  onClick={() => generateContent(segment.id, "SMS")}
                  disabled={segment.sms.generating}
                  className="flex-1 bg-green-500 hover:bg-green-700 text-white text-xs py-2 px-3 rounded"
                >
                  {segment.sms.generating ? 'Generating SMS...' : 'Generate SMS'}
                </button>
              </div>

              {/* Preview Buttons */}
              <div className="flex gap-2 mt-2">
                <button
                  onClick={() => addPreview(segment.id, "Email")}
                  className="flex-1 flex items-center justify-center gap-1 bg-gray-500 hover:bg-gray-600 text-white text-xs py-2 px-3 rounded"
                >
                  <Eye className="w-4 h-4" /> Preview
                </button>
                <button
                  onClick={() => addPreview(segment.id, "SMS")}
                  className="flex-1 flex items-center justify-center gap-1 bg-gray-500 hover:bg-gray-600 text-white text-xs py-2 px-3 rounded"
                >
                  <Eye className="w-4 h-4" /> Preview
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* AI Generated Content */}
        <div className="bg-white rounded-lg p-6 col-span-2">
          <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-orange-500" /> AI Generated Content
          </h2>
          {segments.map(segment => (
            <div key={segment.id} className="border border-orange-300 rounded-lg p-4 mb-4">
              <h3 className="font-medium">{segment.name} ({segment.tone})</h3>
              <p className="text-orange-600 font-semibold">Email:</p>
              <p className="whitespace-pre-line">{segment.email.body || 'No Email yet'}</p>
              <p className="text-green-600 font-semibold mt-2">SMS:</p>
              <p className="whitespace-pre-line">{segment.sms.body || 'No SMS yet'}</p>
            </div>
          ))}
        </div>

        {/* Preview Section */}
        <div className="bg-white rounded-lg p-6 lg:col-span-4">
          <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
            <Mail className="w-5 h-5 text-green-500" /> Previews
          </h2>

          {selectedSegment ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Email Previews */}
              <div>
                <h3 className="font-semibold text-green-600 mb-2">
                  Email Previews ({selectedSegment.email.previews.length}/3)
                </h3>
                {selectedSegment.email.previews.length > 0 ? (
                  selectedSegment.email.previews.map((preview, idx) => (
                    <div key={`email-${idx}`} className="mb-4">
                      <PreviewBox segment={selectedSegment} type="Email" preview={preview} />
                    </div>
                  ))
                ) : (
                  <p className="text-gray-500">No Email previews yet</p>
                )}
              </div>

              {/* SMS Previews */}
              <div>
                <h3 className="font-semibold text-green-600 mb-2">
                  SMS Previews ({selectedSegment.sms.previews.length}/3)
                </h3>
                {selectedSegment.sms.previews.length > 0 ? (
                  selectedSegment.sms.previews.map((preview, idx) => (
                    <div key={`sms-${idx}`} className="mb-4">
                      <PreviewBox segment={selectedSegment} type="SMS" preview={preview} />
                    </div>
                  ))
                ) : (
                  <p className="text-gray-500">No SMS previews yet</p>
                )}
              </div>
            </div>
          ) : (
            <p className="text-gray-500">Select a segment and add a preview</p>
          )}
        </div>
      </div>
    </div>
  );
};


export default AICopywritingTool6;
