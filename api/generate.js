// api/generate.js — NeedNoLawyer
const handler = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const groqKey = process.env.GROQ_API_KEY;
  if (!groqKey) return res.status(500).json({ error: 'AI not configured' });

  const d = req.body || {};
  const today = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
  const relType = d.relType === 'married' ? 'married spouses' : 'common-law partners';
  const kidsText = d.children && d.children.length > 0
    ? d.children.map(c => `${c.name} (born ${c.dob || 'date not provided'})`).join(', ')
    : 'No children';

  const custodyMap = { joint:'Joint custody — equal shared parenting', primary_a:`Primary residence with ${d.nameA}`, primary_b:`Primary residence with ${d.nameB}`, other:'Custom custody arrangement as described' };
  const homeDivMap = { sell:'Sell and split proceeds equally', keepA:`${d.nameA} retains the home and buys out ${d.nameB}`, keepB:`${d.nameB} retains the home and buys out ${d.nameA}`, nohome:'No shared real estate', other:'Other arrangement as described' };
  const supportMap = { none:'Both parties waive spousal support', AtoB:`${d.nameA} pays spousal support to ${d.nameB}`, BtoA:`${d.nameB} pays spousal support to ${d.nameA}` };

  const jurisdictionNotes = getJurisdictionNotes(d.country, d.jurisdiction);

  const prompt = `Draft a complete legal Separation Agreement with the following details:

PARTIES:
- Party A: ${d.nameA || 'Party A'}, born ${d.dobA || 'not provided'}, residing in ${d.cityA || 'not provided'}
- Party B: ${d.nameB || 'Party B'}, born ${d.dobB || 'not provided'}, residing in ${d.cityB || 'not provided'}
- Relationship type: ${relType}
- Date of marriage/cohabitation: ${d.marriageDate || 'not provided'}
- Date of separation: ${d.sepDate || 'not provided'}
- Jurisdiction: ${d.jurisdiction}, ${d.country === 'CA' ? 'Canada' : 'United States'}
- Agreement date: ${today}

CHILDREN: ${kidsText}
${d.hasKids === 'yes' ? `Custody: ${custodyMap[d.custody] || d.custody}
Access schedule: ${d.accessSchedule || 'As agreed between parties'}
Child support: ${d.childSupport} ${d.supportAmount ? '— '+d.supportAmount+'/month' : ''} ${d.supportPayer ? '— Party '+d.supportPayer+' pays' : ''}` : ''}

PROPERTY DIVISION:
Family home: ${homeDivMap[d.homeDiv] || 'Not applicable'}
${d.homeNotes ? 'Home notes: '+d.homeNotes : ''}
Bank accounts: ${d.bankDiv || 'Each party retains their own accounts'}
Investments/RRSPs: ${d.investDiv || 'Each party retains their own'}
Vehicles: ${d.vehicleDiv || 'Each party retains their own vehicle'}
Joint debts: ${d.debtDiv || 'Each party assumes their own debts'}
Other property: ${d.otherDiv || 'Divided by mutual agreement'}

SPOUSAL SUPPORT: ${supportMap[d.spouseSupport] || 'Not specified'}
${d.spouseAmount ? 'Amount: '+d.spouseAmount : ''}
${d.spouseDuration ? 'Duration: '+d.spouseDuration : ''}
${d.spouseNotes ? 'Notes: '+d.spouseNotes : ''}

NAME CHANGE: ${d.nameChange || 'none'}
OTHER TERMS: ${d.otherTerms || 'None'}

JURISDICTION REQUIREMENTS:
${jurisdictionNotes}

Draft a complete, properly formatted Separation Agreement. Include:
1. Title and recitals (who the parties are, date of separation)
2. Definitions
3. Children and custody section (if applicable)
4. Child support section (if applicable)
5. Property division — real estate, financial assets, vehicles, debts, personal property
6. Spousal/partner support
7. Full and final release clause
8. Independent legal advice acknowledgment
9. Governing law
10. Entire agreement clause
11. Signature blocks for both parties with witness lines
12. Brief instruction note on signing requirements

Use formal legal language appropriate for ${d.jurisdiction}. Be thorough and specific.`;

  try {
    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${groqKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'llama-3.3-70b-versatile',
        max_tokens: 4000,
        temperature: 0.2,
        messages: [
          { role: 'system', content: 'You are a legal document drafter specializing in family law separation agreements. Draft complete, properly formatted separation agreements in formal legal language. Output only the document itself with no preamble or commentary.' },
          { role: 'user', content: prompt }
        ]
      })
    });
    const data = await response.json();
    if (data.choices && data.choices[0] && data.choices[0].message) {
      return res.status(200).json({ agreement: data.choices[0].message.content });
    }
    return res.status(500).json({ error: 'Generation failed' });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};

function getJurisdictionNotes(country, jurisdiction) {
  if (country === 'CA') {
    const notes = {
      'Ontario': 'Ontario Family Law Act governs. Separation agreements must be in writing, signed by both parties, and witnessed. No court filing required but recommended to register with the court. Notarization not required but strengthens enforceability.',
      'British Columbia': 'BC Family Law Act governs. Written agreement signed by both parties with witnesses. Can be filed with the Supreme Court of BC for enforcement. Covers both married and unmarried couples equally.',
      'Alberta': 'Alberta Matrimonial Property Act and Family Law Act govern. Written agreement, signed and witnessed. Should be filed with the Court of King\'s Bench for property matters.',
      'Quebec': 'Quebec Civil Code governs. For married couples, a notarized agreement is strongly recommended. Common-law (de facto) partners have limited automatic rights — this agreement is especially important.',
    };
    return notes[jurisdiction] || 'Canadian separation agreements must be in writing, signed by both parties, and witnessed by at least one person per party. Both parties should retain independent legal advice. The agreement may be filed with the appropriate provincial court for enforcement purposes.';
  }
  const notes = {
    'California': 'Community property state. Both parties must disclose all assets and debts. Agreement must be in writing and signed. Consider filing with the Superior Court during divorce proceedings.',
    'Texas': 'Community property state. Written agreement signed by both parties. Should be incorporated into the divorce decree when filed.',
    'New York': 'Equitable distribution state. Written agreement, signed and acknowledged before a notary. Must be acknowledged to be enforceable regarding real property.',
    'Florida': 'Equitable distribution state. Written agreement signed by both parties in the presence of two witnesses. Notarization recommended.',
  };
  return notes[jurisdiction] || 'US separation agreements must be in writing and signed by both parties. Many states require notarization. The agreement is typically incorporated into the divorce decree. Both parties should consider independent legal advice before signing.';
}

module.exports = handler;
