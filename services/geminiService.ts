

import { GoogleGenAI, Type } from '@google/genai';
import { GEMINI_MODEL_NAME } from '../constants';
import { ApplicationType, CotsRiskAssessmentResult, LicenseAnalysisResult, LifecycleStage, Milestone, MilestoneStatus } from '../types'; // Import the updated interface

export const analyzeOpenSourceProject = async (
  projectInfo: string,
): Promise<LicenseAnalysisResult> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const prompt = `Analyze the following open-source project description or repository link and provide concise information about its likely license type, common usage permissions, key compliance considerations, an estimated license duration in months (return 0 for perpetual or not applicable), and a recommended compliance status.
  
  Project Info: "${projectInfo}"

  Please respond in a structured JSON format:
  {
    "licenseType": "string",
    "usagePermissions": "string",
    "complianceConsiderations": "string",
    "estimatedLicenseDurationMonths": "number",
    "recommendedComplianceStatus": "string"
  }`;

  try {
    const response = await ai.models.generateContent({
      model: GEMINI_MODEL_NAME,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            licenseType: { type: Type.STRING },
            usagePermissions: { type: Type.STRING },
            complianceConsiderations: { type: Type.STRING },
            estimatedLicenseDurationMonths: { type: Type.NUMBER }, // New field
            recommendedComplianceStatus: { type: Type.STRING }, // New field
          },
          required: [
            "licenseType",
            "usagePermissions",
            "complianceConsiderations",
            "estimatedLicenseDurationMonths",
            "recommendedComplianceStatus"
          ],
          propertyOrdering: [
            "licenseType",
            "usagePermissions",
            "complianceConsiderations",
            "estimatedLicenseDurationMonths",
            "recommendedComplianceStatus"
          ],
        },
      },
    });

    const jsonText = response.text.trim();
    return JSON.parse(jsonText);
  } catch (error: any) {
    console.error('Error analyzing open-source project with Gemini:', error);
    throw new Error('Failed to analyze open-source project with AI. Please try again.');
  }
};


/**
 * Generates a suggested description for an application based on its name and type.
 */
export const suggestApplicationDescription = async (name: string, type: ApplicationType): Promise<string> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const prompt = `Generate a concise, professional description (2-3 sentences) for an enterprise application named "${name}" of type "${type}". Focus on its likely general purpose, function, and value in a corporate environment.`;

  try {
    const response = await ai.models.generateContent({
      model: GEMINI_MODEL_NAME,
      contents: prompt,
    });
    return response.text.trim();
  } catch (error: any) {
    console.error('Error suggesting application description with Gemini:', error);
    throw new Error('Failed to suggest description with AI. Please try again.');
  }
};

/**
 * Assesses compliance and security risks for COTS applications.
 */
export const assessCotsRisk = async (
  vendorName: string,
  appType: ApplicationType,
  description: string,
): Promise<CotsRiskAssessmentResult> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const prompt = `Assess the potential compliance, security, and operational risks for a Commercial Off-The-Shelf (COTS) application with the following details:
  Vendor: "${vendorName}"
  Type: "${appType}"
  Description: "${description}"

  Provide a summary of key compliance considerations, a recommended overall compliance status (e.g., 'Low Risk', 'Medium Risk', 'High Risk', 'Critical Risk', 'Compliant'), a risk score from 1 (low) to 100 (high), and provide a list of a few specific, actionable mitigation suggestions for the identified compliance considerations, with each suggestion as a separate item in an array.

  Please respond in a structured JSON format:
  {
    "complianceConsiderations": "string",
    "recommendedComplianceStatus": "string",
    "riskScore": "number",
    "mitigationSuggestions": ["string", "string", ...]
  }`;

  try {
    const response = await ai.models.generateContent({
      model: GEMINI_MODEL_NAME,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            complianceConsiderations: { type: Type.STRING },
            recommendedComplianceStatus: { type: Type.STRING },
            riskScore: { type: Type.NUMBER },
            mitigationSuggestions: { 
              type: Type.ARRAY, // Changed to ARRAY
              items: { type: Type.STRING }, // Items are strings
              description: 'List of specific, actionable mitigation suggestions.',
            },
          },
          required: [
            "complianceConsiderations",
            "recommendedComplianceStatus",
            "riskScore",
            "mitigationSuggestions"
          ],
        },
      },
    });

    const jsonText = response.text.trim();
    return JSON.parse(jsonText);
  } catch (error: any) {
    console.error('Error assessing COTS risk with Gemini:', error);
    throw new Error('Failed to assess COTS risk with AI. Please try again.');
  }
};

/**
 * Suggests a standard set of lifecycle milestones for an application.
 */
export const suggestLifecycleMilestones = async (
  type: ApplicationType,
  currentStage: LifecycleStage,
): Promise<Milestone[]> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const prompt = `Suggest a relevant set of 3-5 key lifecycle milestones for a "${type}" application currently in the "${currentStage}" stage. For each milestone, provide a concise name and a suggested due date relative to today (e.g., "in 7 days", "in 30 days"). Assume 'Planned' status.

  Example Output Format:
  [
    { "name": "Initial Design Review", "dueDateRelative": "in 14 days" },
    { "name": "Alpha Testing Complete", "dueDateRelative": "in 45 days" }
  ]
  
  Please provide the response in a structured JSON array, without actually calculating the date, just the relative instruction. I will convert the relative dates on the client side.`;

  try {
    const response = await ai.models.generateContent({
      model: GEMINI_MODEL_NAME,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              name: { type: Type.STRING },
              dueDateRelative: { type: Type.STRING },
            },
            required: ["name", "dueDateRelative"],
          },
        },
      },
    });

    const jsonText = response.text.trim();
    const suggestedMilestones: Array<{ name: string; dueDateRelative: string }> = JSON.parse(jsonText);

    // Convert relative dates to actual ISO dates
    const today = new Date();
    const milestonesWithDates: Milestone[] = suggestedMilestones.map(sm => {
      const dueDate = new Date(today);
      const relativeParts = sm.dueDateRelative.match(/in (\d+) (days|weeks|months)/i);
      if (relativeParts) {
        const num = parseInt(relativeParts[1], 10);
        const unit = relativeParts[2].toLowerCase();
        if (unit === 'days') dueDate.setDate(today.getDate() + num);
        else if (unit === 'weeks') dueDate.setDate(today.getDate() + num * 7);
        else if (unit === 'months') dueDate.setMonth(today.getMonth() + num);
      } else {
        // Default to 30 days if parsing fails
        dueDate.setDate(today.getDate() + 30);
      }

      return {
        id: crypto.randomUUID(),
        name: sm.name,
        dueDate: dueDate.toISOString().split('T')[0], // YYYY-MM-DD
        status: MilestoneStatus.PLANNED,
        dependsOn: [],
      };
    });

    return milestonesWithDates;
  } catch (error: any) {
    console.error('Error suggesting lifecycle milestones with Gemini:', error);
    throw new Error('Failed to suggest milestones with AI. Please try again.');
  }
};

/**
 * Suggests common enterprise integration systems based on application function and type.
 */
export const suggestIntegratedSystems = async (
  appFunction: string,
  appType: ApplicationType,
): Promise<string[]> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const prompt = `Suggest 3-5 common enterprise integration systems (e.g., 'Jira', 'ServiceNow', 'Active Directory', 'Salesforce', 'SAP', 'Tableau', 'Splunk', 'GitLab', 'Confluence') for an application with the following characteristics:
  Function: "${appFunction}"
  Type: "${appType}"

  Provide the suggestions as a JSON array of strings.`;

  try {
    const response = await ai.models.generateContent({
      model: GEMINI_MODEL_NAME,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.STRING,
          },
        },
      },
    });

    const jsonText = response.text.trim();
    return JSON.parse(jsonText);
  } catch (error: any) {
    console.error('Error suggesting integrated systems with Gemini:', error);
    throw new Error('Failed to suggest integrated systems with AI. Please try again.');
  }
};