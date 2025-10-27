import React, { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import Groq from 'groq-sdk';
import './mystyle.css'; // ✅ External CSS import

console.log("API Key:", process.env.REACT_APP_GROQ_API_KEY); // ✅ Debugging line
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

const cleanAIResponse = (text) => {
  if (!text) return text;
  return text.replace(/^Subject:\s*/i, "").trim(); // remove "Subject:"
};

function getFallbackTemplate(offer, tone, type, segmentName) {
  if (type === "Email") {
    return {
      headline: `${segmentName} - Email Preview`,
      body: `Hi <NAME>,\n\nHere's a ${tone.toLowerCase()} email about our latest offer: ${offer}.\n\nCheers!`
    };
  }
  return {
    headline: `${segmentName} - SMS Preview`,
    body: `Hi <NAME>, ${offer} just for you! Hurry, don't miss this ${tone.toLowerCase()} deal.`
  };
}

    async function generateContentWithCaching(segmentName, offer, tone, type, attemptNumber, vertical) {
    let formatInstructions = "";
    let begin_output_rule = "";

    if (type === "Email") {
        formatInstructions = `Create output with:
        - A catchy, high-conversion subject line in "${tone}" tone.
        - An engaging email body focused on persuasion, storytelling, and benefits.
        - Avoid restating the offer exactly as provided; reframe it creatively.
        - Use vivid marketing language, emotions, and strong CTAs.`;
        begin_output_rule = `Begin with "Subject:" line.`;
    } else {
        formatInstructions = `Write a short, attention-grabbing SMS in "${tone}" tone.
        - Avoid copying the offer directly; express it in a fresh, creative way.
        - Focus on urgency, exclusivity, and a clear CTA.`;
        begin_output_rule = `Begin immediately with SMS content.`;
    }

    const prompt = `You are an expert marketing copywriter for a ${vertical} brand.
    Write a highly persuasive ${type} in a "${tone}" tone.

    Follow these rules:
    - ${begin_output_rule}
    - No meta explanations or notes.
    - Don't repeat the offer text exactly; instead, reimagine it to sound unique and emotionally compelling.
    - Highlight the value proposition of: "${offer}" but make it feel fresh, catchy, and impactful.
    - End with a clear and motivating call-to-action.
    - Tailor the message to resonate with this segment: "${segmentName}".

    ${formatInstructions}
    `;
  try {
    const response = await groq.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      messages: [{ role: "user", content: prompt }],
      max_tokens: 600
    });

    let aiMessage = response.choices[0].message.content.trim();
    return {
      headline: `📧 ${segmentName} - ${type} Preview`,
      body: aiMessage
    };
  } catch (error) {
    console.error("Groq Error:", error);
    return null;
  }
}

const AICopyWritingTool8 = ({ setIsAuthenticated }) => {
  const handleLogout = () => {
    localStorage.removeItem("isAuthenticated");
    setIsAuthenticated(false);
  };

  const [offer, setOffer] = useState('50% off on Friday');
  const [vertical, setVertical] = useState('');
  const [successMessage, setSuccessMessage] = useState("");
  const [previewType, setPreviewType] = useState("Email"); // default
  const [segments, setSegments] = useState([
    {
      id: 1, name: 'Segment 1', tone: 'Professional',
      email: { headline: '', body: '', generating: false, previews: [], attempts: 0 },
      sms: { headline: '', body: '', generating: false, previews: [], attempts: 0 }
    },
  ]);
  const [selectedSegment, setSelectedSegment] = useState(null);

  const addSegment = () => {
    if (segments.length >= 4) {
      setSuccessMessage("⚠️ You can only have up to 4 segments.");
      setTimeout(() => setSuccessMessage(""), 3000); // auto hide after 3s
      return;
    }
    const newId = Math.max(...segments.map(s => s.id), 0) + 1;
    setSegments([...segments, {
      id: newId,
      name: `Segment ${newId}`,
      tone: 'Professional',
      email: { headline: '', body: '', generating: false, previews: [], attempts: 0 },
      sms: { headline: '', body: '', generating: false, previews: [], attempts: 0 }
    }]);
  };

  const removeSegment = (id) => {
    setSegments(segments.filter(s => s.id !== id));
    if (selectedSegment?.id === id) setSelectedSegment(null);
  };

  const updateSegmentTone = (id, tone) => {
    setSegments(prev => prev.map(s => s.id === id ? { ...s, tone } : s));
  };

  const generateContent = async (segmentId, type) => {
    if (!vertical) {
      setSuccessMessage("⚠️ Please select a vertical before generating content.");
      setTimeout(() => setSuccessMessage(""), 3000); // auto hide after 3s
      return;
    }

    const segment = segments.find(s => s.id === segmentId);
    // ✅ Show success only once (for first segment)
    if (segmentId === segments[0].id) {
      setSuccessMessage(`✅ Generating ${type} content...`);
      setTimeout(() => setSuccessMessage(""), 3000); // auto hide after 3s
    }


    setSegments(prev => prev.map(s =>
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
    ));

    const attemptNumber = segment[type.toLowerCase()].attempts + 1;
    let aiResult = await generateContentWithCaching(segment.name, offer, segment.tone, type, attemptNumber, vertical);
    if (!aiResult) aiResult = getFallbackTemplate(offer, segment.tone, type, segment.name);

    setSegments(prev => prev.map(s =>
      s.id === segmentId
        ? {
            ...s,
            [type.toLowerCase()]: {
              ...s[type.toLowerCase()],
              headline: aiResult.headline,
              body: aiResult.body,
              generating: false
            }
          }
        : s
    ));
  };

  const addPreview = (segmentId, type) => {
    let alertShown = false;
    setSegments(prev =>
      prev.map(s => {
        if (s.id !== segmentId) return s;
        const key = type.toLowerCase();
        const t = s[key];

        if (!t.headline || !t.body) return s;

        const isDuplicate = t.previews.some(
          p => p.body === t.body && p.headline === t.headline
        );
        if (isDuplicate) return s;

        if (t.previews.length >= 3) {
          if (!alertShown) {
            setSuccessMessage(`⚠️ You can only have up to 3 ${type} previews.`);
            setTimeout(() => setSuccessMessage(""), 3000); // auto hide after 3s
            alertShown = true;
          }
          return s;
        }

        const updated = {
          ...s,
          [key]: {
            ...t,
            previews: [...t.previews, { headline: t.headline, body: t.body }]
          }
        };
        setSelectedSegment(updated);
        return updated;
      })
    );
  };

  return (
    <div>
      {/* Floating Background */}
      <div className="bg-effects">
        <div className="floating-orb orb1"></div>
        <div className="floating-orb orb2"></div>
        <div className="floating-orb orb3"></div>
      </div>

      {/* Header */}
      <div className="header">
        <h1>AI Powered - Content Creator</h1>
        <p>Create and manage your marketing campaigns with AI-powered content generation</p>
        <button onClick={handleLogout} className="btn-logout">Logout</button>
      </div>

      {/* Success / Error Message */}
      {successMessage && (
        <div className={`status-message ${successMessage.includes("⚠️") ? "error" : "success"}`}>
          {successMessage}
        </div>
      )}


      {/* Dashboard */}
      <div className="dashboard">
        {/* Offer Card */}
        <div className="card offer-card">
          <div className="card-header"><div className="card-icon">🎯</div><div className="card-title">Offer</div></div>
          <input type="text" className="offer-input" value={offer} onChange={e => setOffer(e.target.value)} placeholder="Enter your offer" />
        </div>

        {/* Vertical Card */}
        <div className="card vertical-card">
          <div className="card-header"><div className="card-icon">🏢</div><div className="card-title">Vertical</div></div>
          <select className="vertical-select" value={vertical} onChange={e => setVertical(e.target.value)}>
            <option value="">Select a Vertical</option>
            {[
            "Supermarkets & Grocery", "Fashion & Apparel", "Online Retail / E-commerce", "Electronics & Appliances",  
            "Home & Furniture", "Banking", "Insurance", "Investment & Wealth Management",  
            "Fintech", "Accounting & Tax Services", "Hospitals & NHS Trusts", "Private Clinics & Healthcare Providers",  
            "Pharmaceutical Companies", "Medical Equipment & Supplies", "Health Insurance", "Software & SaaS",  
            "IT Services & Consulting", "E-commerce Platforms & Marketplaces", "Artificial Intelligence & Machine Learning", "Cybersecurity",  
            "Mobile Operators", "Broadband & Internet Providers", "Satellite & TV Providers", "Network Infrastructure & Equipment",  
            "Oil & Gas", "Renewable Energy", "Electricity & Gas Providers", "Water & Waste Management",  
            "Property Development", "Construction & Infrastructure", "Real Estate Agencies", "Property Management & Facilities Services",  
            "Airlines", "Rail Operators", "Shipping & Freight", "Courier & Delivery Services",  
            "Public Transport", "Hotels & Resorts", "Restaurants & Cafés", "Pubs & Bars",
            "Entertainment & Tourism", "Fitness & Wellness", "Newspapers & Magazines", "Broadcasting (TV & Radio)",  
            "Digital Media & Streaming", "Advertising & Marketing", "Publishing & Printing", "Vehicle Manufacturers",  
            "Dealerships & Sales", "Automotive Parts & Services", "Electric & Autonomous Vehicles", "Legal Services", 
            "Consulting & Advisory", "Recruitment & HR Services", "Marketing & Advertising", "Audit & Accounting",
            "Universities & Colleges", "Private Schools & Academies", "Online Learning Platforms", "Vocational & Technical Training",  
            "Farming & Crop Production", "Livestock & Dairy", "Food Processing & Packaging", "Agrochemicals & Fertilizers",
            "Industrial Equipment & Machinery", "Chemicals & Materials", "Automotive & Aerospace Manufacturing", "Electronics & Consumer Goods", 
            ].map(v => <option key={v} value={v}>{v}</option>)}
          </select>
        </div>

        {/* Segments Card */}
        <div className="card segments-card">
          <div className="card-header"><div className="card-icon">👥</div><div className="card-title">Segments</div></div>
          {segments.map(segment => (
            <div key={segment.id} className="segment-item">
              <input type="text" className="segment-name" value={segment.name} 
                onChange={e => setSegments(prev => prev.map(s => s.id === segment.id ? { ...s, name: e.target.value } : s))} />
              <select className="segment-type" value={segment.tone} onChange={e => updateSegmentTone(segment.id, e.target.value)}>
                {TONE_OPTIONS.map(tone => <option key={tone} value={tone}>{tone}</option>)}
              </select>
              <button className="delete-segment" onClick={() => removeSegment(segment.id)}><Trash2 size={16} /></button>
            </div>
          ))}

          <button className="add-segment" onClick={addSegment}><Plus size={16} /> Add Segment</button>

          <div className="generate-actions">
            <button className="btn btn-primary" onClick={() => segments.forEach(s => generateContent(s.id, "Email"))}>Generate Email</button>
            <button className="btn btn-secondary" onClick={() => segments.forEach(s => generateContent(s.id, "SMS"))}>Generate SMS</button>
          </div>

          <div className="generate-actions" style={{ marginTop: '0.5rem' }}>
            <button
              className="btn btn-outline"
              onClick={() => {
                setPreviewType("Email"); // ✅ switch preview mode
                let limitReached = false;
                segments.forEach(s => {
                  if (s.email.previews.length >= 3) {
                    limitReached = true;
                  } else {
                    addPreview(s.id, "Email");
                  }
                });
                if (limitReached) 
                  setSuccessMessage("⚠️ You can only have up to 3 Email previews per segment.");
                  setTimeout(() => setSuccessMessage(""), 3000); // auto hide after 3s
              }}
            >
              👁 Preview Email
            </button>

            <button
              className="btn btn-outline"
              onClick={() => {
                setPreviewType("SMS"); // ✅ switch preview mode
                let limitReached = false;
                segments.forEach(s => {
                  if (s.sms.previews.length >= 3) {
                    limitReached = true;
                  } else {
                    addPreview(s.id, "SMS");
                  }
                });
                if (limitReached) 
                  setSuccessMessage("⚠️ You can only have up to 3 SMS previews per segment.");
                  setTimeout(() => setSuccessMessage(""), 3000); // auto hide after 3s
              }}
            >
              👁 Preview SMS
            </button>

          </div>
        </div>

        {/* AI Generated Content Card */}
        <div className="card ai-content-card">
          <div className="card-header"><div className="card-icon">🤖</div><div className="card-title">AI Generated Content</div></div>
          {segments.map(segment => (
            <div key={segment.id} className="content-section">
              <span className="content-label">{segment.name} ({segment.tone})</span>
              <div className="content-section">
                <span className="content-label email-label">Email:</span>
                <span className="content-status">
                  {segment.email.generating 
                    ? "Generating..." 
                    : (segment.email.body ? "Generated ✅" : "No Email yet")}
                </span>
              </div>
              <div className="content-section">
                <span className="content-label sms-label">SMS:</span>
                <span className="content-status">
                  {segment.sms.generating 
                    ? "Generating..." 
                    : (segment.sms.body ? "Generated ✅" : "No SMS yet")}
                </span>
              </div>
            </div>
          ))}
        </div>

        {/* Previews Card */}
        <div className="card previews-card">
          <div className="card-header" style={{ justifyContent: "flex-start" }}>
            <div className="card-icon">📧</div>
            <div className="card-title">Previews ({previewType})</div>
          </div>

          {segments.some(s => s[previewType.toLowerCase()].previews.length > 0) ? (
            segments.map(segment => (
              <div key={segment.id} style={{ marginBottom: "1.5rem", textAlign: "left" }}>
                <h3 className="preview-tone-heading">Tone - ({segment.tone})</h3>

                {segment[previewType.toLowerCase()].previews.map((p, i) => (
                  <div
                    key={`${previewType.toLowerCase()}-${segment.id}-${i}`}
                    style={{
                      background: "rgba(255,255,255,0.05)",
                      padding: "1rem",
                      borderRadius: "12px",
                      marginBottom: "1rem",
                      border: "1px solid rgba(255,255,255,0.1)",
                      textAlign: "left"
                    }}
                  >
                    <strong>{p.headline}</strong>
                    <pre style={{ marginTop: "0.5rem", whiteSpace: "pre-wrap" }}>
                      {p.body}
                    </pre>
                  </div>
                ))}
              </div>
            ))
          ) : (
            <div className="preview-message">No {previewType} previews yet</div>
          )}
        </div>

      </div>
    </div>
  );
};

export default AICopyWritingTool8;
