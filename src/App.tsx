import { useEffect, useState } from 'react'
import { LoopDoneScreen, RoundSummaryScreen } from './components/LoopScreens'
import { QuizScreen } from './components/QuizScreen'
import { ResultScreen } from './components/ResultScreen'
import { StartScreen } from './components/StartScreen'
import { StatsScreen } from './components/StatsScreen'
import { questions } from './data'
import {
  applyRoundToSaved,
  EMPTY_STATS,
  finishRound,
  loadWrongIds,
  saveWrongIds,
  startFromSaved,
  type LoopStats,
  type RoundSummary,
} from './lib/loop'
import { createSession, type Answer, type Session } from './lib/quiz'
import {
  clearStats,
  confusedQuestions,
  EMPTY_STORE,
  loadStats,
  recordRound,
  saveStats,
  summarize,
  type StatsStore,
} from './lib/stats'

type Stage =
  | { name: 'setup' }
  | { name: 'stats' }
  | { name: 'quiz'; id: number; session: Session; stats: LoopStats }
  | {
      name: 'result'
      id: number
      session: Session
      answers: Answer[]
      elapsedMs: number
      stats: LoopStats
      /** Vòng 2 chờ sẵn; null khi vòng đầu không có câu sai. */
      next: Session | null
    }
  | { name: 'roundEnd'; id: number; stats: LoopStats; next: Session; summary: RoundSummary }
  | { name: 'loopDone'; id: number; stats: LoopStats }

export default function App() {
  const [stage, setStage] = useState<Stage>({ name: 'setup' })
  // Đọc danh sách câu sai đã lưu đúng một lần khi app mở.
  const [savedWrong, setSavedWrong] = useState<string[]>(() => loadWrongIds())
  // Thống kê các câu đã trả lời, cũng đọc đúng một lần khi app mở.
  const [statsStore, setStatsStore] = useState<StatsStore>(() => loadStats())
  const confusedIds = confusedQuestions(statsStore, questions).map((record) => record.question.id)

  const startSession = (session: Session, stats: LoopStats = EMPTY_STATS) => {
    // Mỗi vòng một id riêng để màn hình làm bài luôn bắt đầu với state mới.
    const id = ('id' in stage ? stage.id : 0) + 1
    setStage({ name: 'quiz', id, session, stats })
  }

  const goHome = () => setStage({ name: 'setup' })

  const saveRound = (session: Session, answers: Answer[]) => {
    const next = applyRoundToSaved(savedWrong, session, answers)
    saveWrongIds(next)
    setSavedWrong(next)
  }

  /** Ghi các câu đã trả lời của một bài hoặc một vòng vào thống kê. */
  const logRound = (session: Session, answers: Answer[]) => {
    const next = recordRound(statsStore, session, answers)
    saveStats(next)
    setStatsStore(next)
  }

  /** Chốt một vòng: lưu danh sách câu sai rồi quyết định màn hình tiếp theo. */
  const completeRound = (
    current: { id: number; session: Session; stats: LoopStats },
    answers: Answer[],
    elapsedMs: number,
  ) => {
    logRound(current.session, answers)
    saveRound(current.session, answers)
    const outcome = finishRound(current.stats, current.session, answers)
    const base = { id: current.id, stats: outcome.stats }

    // Vòng đầu vẫn xem kết quả đầy đủ; các vòng lặp thì chuyển sang màn hoàn thành.
    if (current.session.round === undefined) {
      setStage({
        name: 'result',
        ...base,
        session: current.session,
        answers,
        elapsedMs,
        next: outcome.kind === 'continue' ? outcome.next : null,
      })
    } else if (outcome.kind === 'done') {
      setStage({ name: 'loopDone', ...base })
    } else {
      setStage({ name: 'roundEnd', ...base, next: outcome.next, summary: outcome.summary })
    }
  }

  const stageName = stage.name

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [stageName])

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      <div className="mx-auto max-w-3xl px-4 py-6 md:py-10">
        {stage.name === 'setup' && (
          <StartScreen
            onStart={(setup) => startSession(createSession(questions, setup))}
            savedWrongCount={savedWrong.length}
            onPracticeSaved={() => {
              const run = startFromSaved(savedWrong, questions)
              if (run.session.items.length > 0) startSession(run.session, run.stats)
            }}
            statsSummary={summarize(statsStore, questions)}
            onOpenStats={() => setStage({ name: 'stats' })}
            confusedCount={confusedIds.length}
            onPracticeConfused={() => {
              const run = startFromSaved(confusedIds, questions)
              if (run.session.items.length > 0) startSession(run.session, run.stats)
            }}
          />
        )}

        {stage.name === 'stats' && (
          <StatsScreen
            stats={statsStore}
            onBack={goHome}
            onClear={() => {
              clearStats()
              setStatsStore(EMPTY_STORE)
            }}
            onPractice={(ids) => {
              const run = startFromSaved(ids, questions)
              if (run.session.items.length > 0) startSession(run.session, run.stats)
            }}
            confusedIds={confusedIds}
          />
        )}

        {stage.name === 'quiz' && (
          <QuizScreen
            key={stage.id}
            session={stage.session}
            onFinish={(answers, elapsedMs) => completeRound(stage, answers, elapsedMs)}
            onQuit={(answers) => {
              logRound(stage.session, answers)
              // Dừng giữa vòng lặp: câu trả lời đúng được gỡ, câu chưa làm vẫn giữ.
              if (stage.session.round !== undefined) saveRound(stage.session, answers)
              goHome()
            }}
          />
        )}

        {stage.name === 'result' && (
          <ResultScreen
            session={stage.session}
            answers={stage.answers}
            elapsedMs={stage.elapsedMs}
            onRedoWrong={() => {
              const next = stage.next
              if (next) startSession(next, stage.stats)
            }}
            onRetry={() => startSession(createSession(questions, stage.session.setup))}
            onRestart={goHome}
          />
        )}

        {stage.name === 'roundEnd' && (
          <RoundSummaryScreen
            summary={stage.summary}
            onNext={() => startSession(stage.next, stage.stats)}
            onStop={goHome}
          />
        )}

        {stage.name === 'loopDone' && <LoopDoneScreen stats={stage.stats} onHome={goHome} />}
      </div>
    </div>
  )
}
