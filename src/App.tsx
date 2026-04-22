import { useState, useEffect, useRef } from 'react'
import Anthropic from '@anthropic-ai/sdk'
import './index.css'

const CATEGORIES = [
  {
    id: 'Animals', label: 'Animals', emoji: '🐾',
    color: '#FF9F43', shadow: '#CC7A2E', textColor: '#fff', bg: '#FFF8F0',
  },
  {
    id: 'Food', label: 'Food', emoji: '🍕',
    color: '#EE5A24', shadow: '#B7450F', textColor: '#fff', bg: '#FFF0EB',
  },
  {
    id: 'School', label: 'School', emoji: '📚',
    color: '#0ABDE3', shadow: '#0884AA', textColor: '#fff', bg: '#E8FAFE',
  },
  {
    id: 'Space', label: 'Space', emoji: '🚀',
    color: '#5F27CD', shadow: '#4319A0', textColor: '#fff', bg: '#F0ECFF',
  },
  {
    id: 'Superheroes', label: 'Superheroes', emoji: '🦸',
    color: '#FECA57', shadow: '#C9A03E', textColor: '#333', bg: '#FFFBEE',
  },
  {
    id: 'General', label: 'General', emoji: '😂',
    color: '#1DD1A1', shadow: '#13AB81', textColor: '#fff', bg: '#EAFAF5',
  },
] as const

type Category = typeof CATEGORIES[number]
type JokePhase = 'fetching' | 'setup' | 'punchline' | 'error'

const apiKey = import.meta.env.VITE_ANTHROPIC_API_KEY ?? ''
const keyMissing = !apiKey || apiKey === 'paste_your_key_here'

const client = new Anthropic({
  apiKey,
  dangerouslyAllowBrowser: true,
})

export default function App() {
  const [screen, setScreen] = useState<'menu' | 'joke'>('menu')
  const [category, setCategory] = useState<Category>(CATEGORIES[0])
  const [phase, setPhase] = useState<JokePhase>('fetching')
  const [setup, setSetup] = useState('')
  const [punchline, setPunchline] = useState('')
  const [jokeHistory, setJokeHistory] = useState<string[]>([])
  const [emojiFlash, setEmojiFlash] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  function clearTimer() {
    if (timerRef.current) {
      clearTimeout(timerRef.current)
      timerRef.current = null
    }
  }

  async function fetchJoke(cat: Category, history: string[]) {
    clearTimer()
    setPhase('fetching')
    setSetup('')
    setPunchline('')
    setErrorMsg('')
    setEmojiFlash(false)

    const historyNote =
      history.length > 0
        ? `\n\nDO NOT repeat these jokes already told:\n${history
            .map((j, i) => `${i + 1}. ${j}`)
            .join('\n')}`
        : ''

    try {
      const response = await client.messages.create({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 256,
        messages: [
          {
            role: 'user',
            content: `Generate ONE funny, completely kid-friendly joke (ages 6–12) in the "${cat.id}" category.

Respond with ONLY a raw JSON object — no markdown, no extra text:
{"setup": "setup question here", "punchline": "funny punchline here"}

Rules:
- Setup must be a short question (Why did...? What do you call...? Knock knock? etc.)
- Punchline must be a clever pun or wordplay
- Keep both under 20 words each
- 100% clean and appropriate for young children${historyNote}`,
          },
        ],
      })

      const raw =
        response.content[0].type === 'text'
          ? response.content[0].text.trim()
          : ''

      const match = raw.match(/\{[\s\S]*\}/)
      if (!match) throw new Error('No JSON in response')
      const parsed = JSON.parse(match[0]) as { setup?: string; punchline?: string }
      if (!parsed.setup || !parsed.punchline) throw new Error('Missing joke fields')

      const jokeKey = `${parsed.setup} — ${parsed.punchline}`
      const newHistory = [...history.slice(-9), jokeKey]
      setJokeHistory(newHistory)

      setSetup(parsed.setup)
      setPhase('setup')

      timerRef.current = setTimeout(() => {
        setPunchline(parsed.punchline!)
        setPhase('punchline')
        setEmojiFlash(true)
        setTimeout(() => setEmojiFlash(false), 800)
      }, 1500)
    } catch (err) {
      console.error(err)
      setErrorMsg("Oops! The joke machine got stage fright! Give it another go! 😅")
      setPhase('error')
    }
  }

  function handleCategoryClick(cat: Category) {
    const freshHistory: string[] = []
    setCategory(cat)
    setJokeHistory(freshHistory)
    setScreen('joke')
    void fetchJoke(cat, freshHistory)
  }

  function handleAnotherOne() {
    void fetchJoke(category, jokeHistory)
  }

  function handleBackToMenu() {
    clearTimer()
    setScreen('menu')
    setPhase('fetching')
    setSetup('')
    setPunchline('')
    setJokeHistory([])
    setErrorMsg('')
  }

  useEffect(() => () => clearTimer(), [])

  const bg =
    screen === 'joke'
      ? `linear-gradient(135deg, ${category.bg} 0%, #ffffff 55%, ${category.bg} 100%)`
      : 'linear-gradient(135deg, #6c5ce7 0%, #a29bfe 40%, #fd79a8 100%)'

  if (keyMissing) {
    return <SetupScreen />
  }

  return (
    <div className="app" style={{ background: bg }}>
      {screen === 'menu' ? (
        <MenuScreen onCategoryClick={handleCategoryClick} />
      ) : (
        <JokeScreen
          category={category}
          phase={phase}
          setup={setup}
          punchline={punchline}
          emojiFlash={emojiFlash}
          errorMsg={errorMsg}
          onAnotherOne={handleAnotherOne}
          onBack={handleBackToMenu}
        />
      )}
    </div>
  )
}

function SetupScreen() {
  return (
    <div className="app setup-bg">
      <div className="setup-card">
        <div className="setup-emoji">🔑</div>
        <h1 className="setup-title">One quick step!</h1>
        <p className="setup-desc">
          Ha-Ha HQ uses AI to generate jokes, which needs a free API key from Anthropic.
        </p>

        <div className="setup-steps">
          <div className="setup-step">
            <span className="step-num">1</span>
            <div className="step-text">
              <strong>Get your free key</strong>
              <span>
                Go to{' '}
                <a href="https://console.anthropic.com" target="_blank" rel="noreferrer">
                  console.anthropic.com
                </a>
                , sign up, then click <em>API Keys → Create Key</em>. Copy the key (starts with <code>sk-ant-…</code>).
              </span>
            </div>
          </div>

          <div className="setup-step">
            <span className="step-num">2</span>
            <div className="step-text">
              <strong>Add it to the app</strong>
              <span>
                Open <code>ha-ha-hq\.env</code> in Notepad, replace{' '}
                <code>paste_your_key_here</code> with your key, save the file, then
                restart the app (<kbd>Ctrl+C</kbd> → <kbd>npm run dev</kbd>).
              </span>
            </div>
          </div>
        </div>

        <p className="setup-footer">That's it — jokes incoming! 🎉</p>
      </div>
    </div>
  )
}

function MenuScreen({
  onCategoryClick,
}: {
  onCategoryClick: (cat: Category) => void
}) {
  return (
    <div className="menu-screen">
      <div className="title-area">
        <span className="title-mascot" role="img" aria-label="comedy masks">🎭</span>
        <h1 className="title">Ha-Ha HQ</h1>
        <p className="subtitle">The Joke Headquarters for Kids!</p>
        <p className="pick-prompt">Pick a category and get ready to laugh:</p>
      </div>

      <div className="categories-grid">
        {CATEGORIES.map((cat, idx) => (
          <button
            key={cat.id}
            className="category-btn"
            style={
              {
                '--delay': `${idx * 0.06}s`,
                backgroundColor: cat.color,
                boxShadow: `0 6px 0 ${cat.shadow}, 0 10px 24px rgba(0,0,0,0.18)`,
                color: cat.textColor,
              } as React.CSSProperties
            }
            onClick={() => onCategoryClick(cat)}
          >
            <span className="cat-emoji" role="img" aria-hidden="true">
              {cat.emoji}
            </span>
            <span className="cat-name">{cat.label}</span>
          </button>
        ))}
      </div>

      <p className="footer-note">Powered by AI · Kid-safe jokes only 🌟</p>
    </div>
  )
}

function JokeScreen({
  category,
  phase,
  setup,
  punchline,
  emojiFlash,
  errorMsg,
  onAnotherOne,
  onBack,
}: {
  category: Category
  phase: JokePhase
  setup: string
  punchline: string
  emojiFlash: boolean
  errorMsg: string
  onAnotherOne: () => void
  onBack: () => void
}) {
  return (
    <div className="joke-screen">
      <div
        className="joke-card"
        style={{
          borderColor: `${category.color}70`,
          boxShadow: `0 8px 40px ${category.shadow}35`,
        }}
      >
        {/* Badge */}
        <div
          className="joke-badge"
          style={{ backgroundColor: category.color, color: category.textColor }}
        >
          <span role="img" aria-label={category.label}>
            {category.emoji}
          </span>{' '}
          {category.label} Jokes
        </div>

        {/* Body */}
        <div className="joke-body">
          {phase === 'fetching' && (
            <div className="loading-area">
              <span
                className="loading-face"
                role="img"
                aria-label="thinking face"
              >
                🤔
              </span>
              <p className="loading-text">Cooking up something hilarious…</p>
              <div className="dots-row">
                <span className="dot" style={{ animationDelay: '0s' }}>●</span>
                <span className="dot" style={{ animationDelay: '0.22s' }}>●</span>
                <span className="dot" style={{ animationDelay: '0.44s' }}>●</span>
              </div>
            </div>
          )}

          {(phase === 'setup' || phase === 'punchline') && (
            <div className="joke-content">
              <p className="joke-setup slide-up">{setup}</p>

              {phase === 'setup' && (
                <div className="pause-dots">
                  <div className="dots-row">
                    <span className="dot" style={{ animationDelay: '0s' }}>●</span>
                    <span className="dot" style={{ animationDelay: '0.22s' }}>●</span>
                    <span className="dot" style={{ animationDelay: '0.44s' }}>●</span>
                  </div>
                </div>
              )}

              {phase === 'punchline' && (
                <div className="punchline-wrapper bounce-in">
                  <span
                    className={`punch-emoji ${emojiFlash ? 'flash-emoji' : ''}`}
                    role="img"
                    aria-label="category emoji"
                  >
                    {category.emoji}
                  </span>
                  <p className="joke-punchline">{punchline}</p>
                  <span
                    className={`confetti-row ${emojiFlash ? 'confetti-show' : ''}`}
                    aria-hidden="true"
                  >
                    🎉 😂 🤣 🎊
                  </span>
                </div>
              )}
            </div>
          )}

          {phase === 'error' && (
            <div className="error-area">
              <span className="error-emoji" role="img" aria-label="nervous face">
                😅
              </span>
              <p className="error-text">{errorMsg}</p>
            </div>
          )}
        </div>

        {/* Actions */}
        {(phase === 'punchline' || phase === 'error') && (
          <div className="action-area">
            <button
              className="btn-another pop-in"
              style={{
                backgroundColor: category.color,
                boxShadow: `0 5px 0 ${category.shadow}`,
                color: category.textColor,
              }}
              onClick={onAnotherOne}
            >
              {phase === 'error' ? 'Try Again! 🎲' : 'Another one! 🎉'}
            </button>
            <button className="btn-back" onClick={onBack}>
              ← Back to Menu
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
