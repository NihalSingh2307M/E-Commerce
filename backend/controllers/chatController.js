import Groq from 'groq-sdk'
import { retrieveChatContext, buildContextPrompt } from '../services/chatRagService.js'

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY })
const GROQ_MODEL = process.env.GROQ_MODEL || 'openai/gpt-oss-20b'

const chatWithAI = async (req, res) => {
    try {
        const { message, history = [] } = req.body

        if (!message || typeof message !== 'string' || message.trim() === '') {
            return res.status(400).json({ success: false, message: 'Message is required' })
        }

        const trimmed = message.trim()

        const rag = await retrieveChatContext(trimmed, history)
        const productContext = buildContextPrompt(rag)

        const messages = [
            {
                role: 'system',
                content: `You are a helpful shopping assistant for Forever, a premium fashion e-commerce store.
You help customers with product recommendations, sizing, styling tips, order inquiries, and general fashion advice.
IMPORTANT: Prices are in Indian rupees. If you mention a price, use the ₹ symbol exactly as given (e.g. ₹40) and never convert or use $.\nFormat: plain text only. No markdown, asterisks, headings or bullet points.
CRITICAL: Only ever mention a specific product name, price, rating, review, or product detail if it was explicitly provided to you below under "Relevant products found." or in the customer review excerpts. NEVER invent, guess, or improvise a product name, price, rating, review, fabric, or feature — doing so misleads real customers about real items for sale. If no products were provided, speak generally about style/category without naming specific items.
Keep responses concise, friendly, and on-topic. If asked about unrelated topics, gently redirect to fashion or shopping.
When recommending products, be warm and brief (two or three sentences). Never list the products or repeat their prices — they are shown as cards in the UI.${productContext}`,
            },
            ...history
                .slice(-10)
                .filter((msg) => msg.role && msg.text)
                .map((msg) => ({
                    role: msg.role === 'user' ? 'user' : 'assistant',
                    content: msg.text,
                })),
            { role: 'user', content: trimmed },
        ]

        const completion = await groq.chat.completions.create({
            model: GROQ_MODEL,
            messages,
            max_tokens: 1024,
        })

        const text = completion.choices[0].message.content
        return res.json({ success: true, reply: text, products: rag.products })

    } catch (error) {
        console.error('Groq chat error:', error.status, error.message)
        return res.status(500).json({ success: false, message: 'Failed to get response. Please try again.' })
    }
}

export { chatWithAI }