"use server";

import { db } from "@/lib/prisma";
import { auth } from "@clerk/nextjs/server";
import { GoogleGenerativeAI } from "@google/generative-ai";

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

export const generateAIInsights = async (industry) => {
  try {
    console.log("Generating AI insights for industry:", industry);
    
    const model = genAI.getGenerativeModel({ 
      model: "gemini-2.0-flash"
    });
  
    const prompt = `
          Analyze the current state of the ${industry} industry and provide insights in ONLY the following JSON format without any additional notes or explanations:
          {
            "salaryRanges": [
              { "role": "string", "min": number, "max": number, "median": number, "location": "string" }
            ],
            "growthRate": number,
            "demandLevel": "High" | "Medium" | "Low",
            "topSkills": ["skill1", "skill2"],
            "marketOutlook": "Positive" | "Neutral" | "Negative",
            "keyTrends": ["trend1", "trend2"],
            "recommendedSkills": ["skill1", "skill2"]
          }
          
          IMPORTANT: Return ONLY the JSON. No additional text, notes, or markdown formatting.
          Include at least 5 common roles for salary ranges.
          Growth rate should be a percentage.
          Include at least 5 skills and trends.
        `;

    const result = await model.generateContent(prompt);
    const response = result.response;
    const text = response.text();
    console.log("AI Response:", text);
    
    const cleanedText = text.replace(/```(?:json)?\n?/g, "").trim();
    const parsedData = JSON.parse(cleanedText);
    
    console.log("Parsed AI insights:", parsedData);
    return parsedData;
  } catch (error) {
    console.error("Error generating AI insights - Full error:", error);
    console.error("Error details:", error.message, error.stack);
    
    // Return default data if AI generation fails
    return {
      salaryRanges: [
        { role: "Entry Level", min: 40000, max: 60000, median: 50000, location: "US" },
        { role: "Mid Level", min: 60000, max: 90000, median: 75000, location: "US" },
        { role: "Senior Level", min: 90000, max: 130000, median: 110000, location: "US" },
        { role: "Lead", min: 120000, max: 160000, median: 140000, location: "US" },
        { role: "Manager", min: 140000, max: 180000, median: 160000, location: "US" }
      ],
      growthRate: 5.0,
      demandLevel: "High",
      topSkills: ["Communication", "Problem Solving", "Technical Skills", "Leadership", "Adaptability"],
      marketOutlook: "Positive",
      keyTrends: ["Digital Transformation", "Remote Work", "AI Integration", "Sustainability", "Innovation"],
      recommendedSkills: ["Data Analysis", "Project Management", "Cloud Computing", "Automation", "Strategic Thinking"]
    };
  }
};

export async function getIndustryInsights() {
  const { userId } = await auth();
  if (!userId) throw new Error("Unauthorized");

  const user = await db.user.findUnique({
    where: { clerkUserId: userId },
    include: {
      industryInsight: true,
    },
  });

  if (!user) throw new Error("User not found");

  // If no insights exist, generate them
  if (!user.industryInsight) {
    const insights = await generateAIInsights(user.industry);

    const industryInsight = await db.industryInsight.create({
      data: {
        industry: user.industry,
        ...insights,
        nextUpdate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });

    return industryInsight;
  }

  return user.industryInsight;
}
