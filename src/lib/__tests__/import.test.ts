// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { COMPAT, pickModels, retryAfterSeconds } from '../ai/providers';
import { cleanOcrText, ocrUsable } from '../import/ocr';
import { docxXmlToText } from '../import/resume';
import { classifyDocText, htmlToText, kindFromName } from '../import/route';
import { asUrl, classifyUrl, originsFor } from '../import/url';

describe('kindFromName', () => {
  it('routes by extension and type', () => {
    expect(kindFromName('cert.JPG')).toBe('image');
    expect(kindFromName('Screenshot 2026-03-01.png', 'image/png')).toBe('image');
    expect(kindFromName('paste', 'image/png')).toBe('image');
    expect(kindFromName('resume.pdf')).toBe('pdf');
    expect(kindFromName('CV.docx')).toBe('docx');
    expect(kindFromName('Basic_LinkedInDataExport.zip')).toBe('archive');
    expect(kindFromName('conversations.json')).toBe('archive');
    expect(kindFromName('notes.md')).toBe('text');
    expect(kindFromName('slides.key')).toBe('unsupported');
  });
});

describe('classifyDocText', () => {
  it('spots a resume by its headings', () => {
    expect(classifyDocText('Ali Khan\nEDUCATION\nFAST NUCES\nPROJECTS\nFormVault\nSkills\nTypeScript')).toBe('resume');
  });
  it('spots a certificate', () => {
    expect(classifyDocText('CERTIFICATE OF PARTICIPATION\nThis is to certify that Ali Khan took part in HackNU 2025')).toBe('certificate');
  });
  it('falls back to a plain document', () => {
    expect(classifyDocText('Our team built a drone that maps crops. We used ROS and OpenCV.')).toBe('document');
  });
});

describe('docxXmlToText', () => {
  it('keeps paragraphs, tabs and entities', () => {
    const xml =
      '<w:document><w:body><w:p><w:r><w:t>Ali &amp; Co</w:t></w:r></w:p><w:p><w:r><w:t>Role</w:t><w:tab/><w:t>Lead</w:t></w:r></w:p></w:body></w:document>';
    expect(docxXmlToText(xml)).toBe('Ali & Co\nRole\tLead');
  });
});

describe('OCR text', () => {
  it('drops junk lines from borders and icons', () => {
    expect(cleanOcrText('|||| ___\nCertificate of Achievement\n~ .\n  Awarded to   the team  \n=====')).toBe(
      'Certificate of Achievement\nAwarded to the team',
    );
  });
  it('judges whether OCR found enough', () => {
    expect(ocrUsable({ text: 'First place at HackNU for building FormVault together', confidence: 82 })).toBe(true);
    expect(ocrUsable({ text: 'Ab cd', confidence: 90 })).toBe(false);
    expect(ocrUsable({ text: 'First place at HackNU for building FormVault together', confidence: 20 })).toBe(false);
  });
});

describe('htmlToText', () => {
  it('reads visible words only', () => {
    expect(htmlToText('<html><head><style>p{}</style></head><body><h1>Hi</h1><script>x()</script><p>There</p></body></html>')).toMatch(/Hi\s*There/);
  });
});

describe('rate limits', () => {
  it('reads the wait from Gemini RetryInfo or a header', () => {
    const body = { error: { details: [{ '@type': 'type.googleapis.com/google.rpc.RetryInfo', retryDelay: '23s' }] } };
    expect(retryAfterSeconds(body, null)).toBe(23);
    expect(retryAfterSeconds({}, '7')).toBe(7);
    expect(retryAfterSeconds({}, null)).toBeUndefined();
  });
});

describe('pasted links', () => {
  it('recognises profiles, docs and pages', () => {
    expect(asUrl('some text https://x.com')).toBeNull();
    expect(classifyUrl(asUrl('https://github.com/Zidarc')!)).toEqual({ kind: 'github', user: 'Zidarc' });
    expect(classifyUrl(asUrl('https://github.com/Zidarc/FormVault')!)).toEqual({ kind: 'github', user: 'Zidarc' });
    expect(classifyUrl(asUrl('https://devpost.com/ali-k')!)).toEqual({ kind: 'devpost', user: 'ali-k' });
    expect(classifyUrl(asUrl('https://docs.google.com/document/d/abc123/edit')!).kind).toBe('gdoc');
    expect(classifyUrl(asUrl('https://www.linkedin.com/posts/x')!).kind).toBe('linkedin');
    const page = asUrl('https://blog.example.com/my-hackathon')!;
    expect(classifyUrl(page).kind).toBe('page');
    expect(originsFor(page)).toEqual(['https://blog.example.com/*']);
    expect(originsFor(asUrl('https://github.com/Zidarc')!)).toEqual([]);
  });
});

describe('OpenAI-format providers', () => {
  it('picks the best free Groq models and skips speech and safety models', () => {
    const ids = ['whisper-large-v3', 'llama-guard-4-12b', 'llama-3.1-8b-instant', 'llama-3.3-70b-versatile', 'openai/gpt-oss-120b']
      .filter((id) => !COMPAT.groq.skip!.test(id));
    expect(pickModels(ids, COMPAT.groq)).toEqual(['openai/gpt-oss-120b', 'llama-3.3-70b-versatile']);
  });
  it('falls back when the model list is unavailable', () => {
    expect(pickModels([], COMPAT.groq)[0]).toBe('openai/gpt-oss-120b');
    expect(COMPAT.openrouter.only!.test('meta-llama/llama-3.3-70b-instruct:free')).toBe(true);
    expect(COMPAT.openrouter.only!.test('openai/gpt-5')).toBe(false);
  });
});
