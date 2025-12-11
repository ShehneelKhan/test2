import React, { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import Groq from 'groq-sdk';
import './mystyle.css'; // ✅ External CSS import
import { addToHistory } from './utils/history';


console.log("API Key:", process.env.REACT_APP_GROQ_API_KEY); // ✅ Debugging line
const groq = new Groq({
  apiKey: process.env.REACT_APP_GROQ_API_KEY,
  dangerouslyAllowBrowser: true
});


const TONE_OPTIONS = [
  "Professional", "Casual", "Friendly", "Persuasive",
  "Inspirational", "Funny", "Urgent", "Luxury", "Playful", "Technical"
];

// Tone compatibility rules for segments (expand anytime)
const TONE_RESTRICTIONS = {
  "Retired Couples": ["Professional", "Technical", "Urgent", "Funny"],
  "Students": ["Professional", "Luxury"],
  "Doctors": ["Funny"],
  "Teenagers": ["Professional", "Technical"],
  "Parents with Kids": ["Technical"],
  "High-Net-Worth Individuals": ["Funny", "Casual"],
  "Budget Shoppers": ["Luxury"],
  "Business Executives": ["Funny", "Playful"],
};

const TONE_RECOMMENDATIONS = {
  "Retired Couples": ["Friendly", "Inspirational", "Casual", "Luxury"],
  "Students": ["Playful", "Casual", "Friendly"],
  "Doctors": ["Professional", "Technical"],
  "Teenagers": ["Funny", "Playful", "Casual"],
  "Parents with Kids": ["Friendly", "Persuasive"],
  "High-Net-Worth Individuals": ["Luxury", "Professional"],
  "Budget Shoppers": ["Urgent", "Persuasive"],
  "Business Executives": ["Professional", "Technical"],
};


const copyToClipboard = (content) => {
  content = content.replace(/AI Output/g, '').replace(/SMS Content/g, '').trim();
  navigator.clipboard.writeText(content);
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

    const prompt = `
You are a world-class direct-response marketing copywriter who writes
punchy, high-performing ${type} messages for a ${vertical} brand.

Your job is to produce content that a real human customer would find:
- Engaging within 1–2 seconds
- Emotionally compelling
- Clear, simple, and benefit-driven
- NOT long, boring, repetitive, or robotic

STRICT RULES FOR ALL OUTPUT:
1. You MUST INCLUDE the offer: "${offer}". Rephrase it differently but it must appear clearly.
2. Keep the content short:
   - Email subject: max 7–9 words.
   - Email body: 4–5 short paragraphs, max 210 words.
   - SMS: max 25–28 words.
3. The tone should match exactly this tone: "${tone}" 
   BUT it must ALWAYS remain customer-friendly, readable, and conversion-oriented.
4. Avoid sounding like AI. Avoid generic phrases like:
   "Dear customer", "We are excited to announce", "Unlock the power of"
5. DO NOT repeat the offer text exactly. Rephrase it in a catchy, emotional, fresh way.
6. ALWAYS end with a strong, clear CTA.
7. NEVER include meta explanations, notes, disclaimers, or any text outside the message itself.

FORMAT RULE:
${type === "Email" ? 'Begin with: "Subject:" then the subject line, then the email body.' : 'Begin directly with the SMS message.'}

Write content tailored for audience segment: "${segmentName}"

Now produce only the final ${type} content:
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
  
  const LS_KEYS = {
    offer: "ai_offer",
    vertical: "ai_vertical",
    segments: "ai_segments"
  };

  const [offer, setOffer] = useState('50% off on Friday');
  const [vertical, setVertical] = useState('');
  const [successMessage, setSuccessMessage] = useState("");
  const [previewType, setPreviewType] = useState("Email"); // default
  const [toastMessage, setToastMessage] = useState("");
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
    setSegments(prev =>
      prev.map(s => {
        if (s.id !== id) return s;

        // 🚨 Check tone compatibility
        // if (!checkToneCompatibility(s.name, tone)) {
        //   setToastMessage(`⚠️ The tone "${tone}" may not fit well for "${s.name}".`);
        //   setTimeout(() => setToastMessage(""), 2500);
        // }

        return { ...s, tone };
      })
    );
  };


  const checkToneCompatibility = (segmentName, tone) => {
    const restricted = TONE_RESTRICTIONS[segmentName];
    if (!restricted) return true; // no rules = always allowed

    return !restricted.includes(tone);
  };

const getToneColor = (segmentName, tone) => {
  const restricted = TONE_RESTRICTIONS[segmentName] || [];
  const recommended = TONE_RECOMMENDATIONS[segmentName] || [];

  if (recommended.includes(tone)) return "green";       // Best choice
  if (restricted.includes(tone)) return "red";          // Avoid
  return "yellow";                                      // Neutral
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

        if (t.previews.length >= 8) {
          if (!alertShown) {
            setSuccessMessage(`⚠️ You can only have up to 8 ${type} previews.`);
            setTimeout(() => setSuccessMessage(""), 3000); // auto hide after 3s
            alertShown = true;
          }
          return s;
        }

       const updated = {
  ...s,
  [key]: {
    ...t,
    previews: [
      ...t.previews,
      { 
        headline: t.headline, 
        body: t.body,
        tone: s.tone   // store tone for this preview
      }
    ]
  }
};

// ✅ Save to history here (DO NOT put inside return)
addToHistory({
  segmentId: s.id,
  segmentName: s.name,
  tone: s.tone,
  type,  // "Email" or "SMS"
  headline: t.headline,
  body: t.body
});

setSelectedSegment(updated);
return updated;

      })
    );
  };

  return (
    <div>
      
      {/* Top-right toast notification */}
      {toastMessage && (
        <div
          style={{
            position: "fixed",
            top: "20px",
            right: "20px",
            background: "rgba(0, 255, 0, 0.15)",
            color: "#9dff9d",
            padding: "0.75rem 1.25rem",
            borderRadius: "8px",
            fontSize: "0.9rem",
            fontWeight: "600",
            border: "1px solid rgba(0,255,0,0.3)",
            backdropFilter: "blur(6px)",
            boxShadow: "0 2px 10px rgba(0,0,0,0.3)",
            zIndex: 9999,
            animation: "fadeInOut 2s ease"
          }}
        >
          {toastMessage}
        </div>
      )}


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
        <br></br>
        <button 
          className="btn-history"
          onClick={() => window.location.href = "/history"}
        >
          View History
        </button>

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
                <select
                  className="segment-type"
                  value={segment.tone}
                  onChange={e => updateSegmentTone(segment.id, e.target.value)}
                >
                  {TONE_OPTIONS.map(tone => {
                    const color = getToneColor(segment.name, tone);

                    return (
                      <option
                        key={tone}
                        value={tone}
                        style={{
                          color:
                            color === "green"
                              ? "#4caf50"
                              : color === "red"
                              ? "#ff5252"
                              : "#ffca28",
                          fontWeight: color === "green" ? "600" : "normal"
                        }}
                      >
                        {tone}
                      </option>
                    );
                  })}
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
                  if (s.email.previews.length >= 8) {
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
                  if (s.sms.previews.length >= 8) {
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
                {/* <h3 className="preview-tone-heading">Tone - ({segment.tone})</h3> */}

                {segment[previewType.toLowerCase()].previews.map((p, i) => (
                  <div
                    key={`${previewType.toLowerCase()}-${segment.id}-${i}`}
                    style={{
                      background: "rgba(255,255,255,0.05)",
                      padding: "1rem",
                      borderRadius: "12px",
                      marginBottom: "1rem",
                      border: "1px solid rgba(255,255,255,0.1)",
                      textAlign: "left",
                      position: "relative"
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <strong>
                        {p.headline}
                        {p.tone && (
                          <span
                            style={{
                              fontWeight: 400,
                              marginLeft: "6px",
                              fontSize: "0.9rem",
                              opacity: 0.7
                            }}
                          >
                            ({p.tone})
                          </span>
                        )}
                      </strong>

                      <button
                        className="btn-copy"
                        onClick={() => {
                          copyToClipboard(`${p.headline}\n\n${p.body}`);
                          setToastMessage("Copied to clipboard!");
                          setTimeout(() => setToastMessage(""), 2000);
                        }}

                      >
                        Copy
                      </button>
                    </div>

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
