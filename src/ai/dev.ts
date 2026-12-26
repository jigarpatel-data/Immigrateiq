
import { config } from 'dotenv';
config();

import '@/ai/flows/immigration-chatbot.ts';
import '@/ai/flows/crs-interview-agent.ts';
import '@/ai/flows/owps-interview-agent.ts';
import '@/ai/flows/score-calculator-master-router.ts';

