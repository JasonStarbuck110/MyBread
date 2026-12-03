import { useEffect, useState } from 'react'
import ToastMeter from '../components/ToastMeter'
import { money } from '../data'
import { getLevelInfo } from '../../shared/mockData'
import { fetchDailyQuests, claimDailyQuest } from '../questsApi'
import { moduleMiniCount } from '../lessonModule/moduleProgress'
import '../dashboard.css'

function assignmentStatus(assignment) {
	switch (assignment.completionStatus) {
		case 'rewarded':
			return { text: 'Done, reward claimed', tone: 'ok' }
		case 'completed':
			return { text: 'Done, reward pending', tone: 'ok' }
		case 'previously_completed':
			return { text: 'Done before it was assigned', tone: '' }
		default:
			return { text: 'To do', tone: 'next' }
	}
}

function questProgressLabel(quest) {
	if (quest.id.startsWith('invest-')) {
		return `${money(quest.progress / 100)} of ${money(quest.target / 100)} invested`
	}
	if (quest.id.startsWith('lesson-')) {
		return `${quest.progress} of ${quest.target} mini-lessons`
	}
	return `${quest.progress} of ${quest.target} quizzes`
}

function dueLabel(date) {
	if (!date) return 'No due date'
	const parsed = new Date(`${String(date).slice(0, 10)}T12:00:00`)
	if (Number.isNaN(parsed.getTime())) return 'No due date'
	return `Due ${parsed.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`
}

export default function Home({
	user,
	total,
	cash,
	xp,
	lessons,
	miniProgress = {},
	setPage,
	onOpenLesson,
	classes = [],
	onJoin,
	assignments = [],
	assignmentsError = '',
	onOpenAssignment,
	token,
	onQuestSync,
	questActivityError = ''
}) {
	const [dailyQuestData, setDailyQuestData] = useState(null)
	const [dailyQuestError, setDailyQuestError] = useState('')
	const [dailyQuestLoading, setDailyQuestLoading] = useState(true)
	const [claimingQuest, setClaimingQuest] = useState(null)
	const [questRewardNotice, setQuestRewardNotice] = useState('')
	const [questClaimError, setQuestClaimError] = useState('')
	const next = lessons.find(l => l.status === 'next')
	const { level, xpCurrent, xpNext, isMaxLevel } = getLevelInfo(xp)
	const classNames = classes.map(cls => cls.name).filter(Boolean).join(', ')
	const firstName = user.name?.trim().split(/\s+/)[0] || 'there'
	const doneMinis = next ? moduleMiniCount(next, miniProgress) : 0
	const openAssignments = assignments.filter(a => !['rewarded', 'completed', 'previously_completed'].includes(a.completionStatus))

	useEffect(() => {
		var cancelled = false

		fetchDailyQuests(token)
			.then(data => {
				if (cancelled) return
				setDailyQuestData(data)
				if (Number.isFinite(data.totalExp)) onQuestSync(data.totalExp)
			})
			.catch(error => {
				if (!cancelled) setDailyQuestError(error.message)
			})
			.finally(() => {
				if (!cancelled) setDailyQuestLoading(false)
			})

		return () => {
			cancelled = true
		}
	}, [token, onQuestSync])

	useEffect(() => {
		if (!questRewardNotice) return

		const timer = setTimeout(() => {
			setQuestRewardNotice('')
		}, 5000)

		return () => clearTimeout(timer)
	}, [questRewardNotice])

	async function handleClaimQuest(questId) {
		if (claimingQuest !== null) return

		setClaimingQuest(questId)
		setQuestClaimError('')
		setQuestRewardNotice('')

		try {
			const result = await claimDailyQuest(
				token,
				questId,
				dailyQuestData.dayKey
			)

			setDailyQuestData(previous => ({
				...previous,
				totalExp: result.totalExp,
				quests: previous.quests.map(quest =>
					quest.id === questId
						? {
							...quest,
							completed: true,
							rewarded: true,
							progress: quest.target
						}
						: quest
				)
			}))

			if (Number.isFinite(result.totalExp)) {
				onQuestSync(result.totalExp)
			}

			if (result.awardedExp > 0) {
				setQuestRewardNotice(
					`Daily quest reward: +${result.awardedExp} XP!`
				)
			} else {
				setQuestRewardNotice(
					'This quest reward has already been claimed.'
				)
			}

		} catch (error) {
			setQuestClaimError(
				error.message || 'Could not claim quest reward.'
			)
		} finally {
			setClaimingQuest(null)
		}
	}

	return (
		<div className="dash">
			<header className="dash-header">
				<div>
					<h1 className="dash-greeting">Hi, {firstName}</h1>
					<p className="dash-classes">
						{classNames || 'You are not in a class yet. Join one with the code from your teacher.'}
					</p>
				</div>
				<button type="button" className="btn ghost" onClick={onJoin}>
					Join a class
				</button>
			</header>

			<section className="dash-hero" aria-labelledby="dash-next">
				<div className="dash-hero-body">
					{next ? (
						<>
							<p className="dash-hero-kicker">Module {next.id} of {lessons.length}</p>
							<h2 className="dash-hero-title" id="dash-next">{next.title}</h2>
							<div className="dash-hero-progress" aria-hidden="true">
								{next.screens.map((_, i) => (
									<span key={i} className={i < doneMinis ? 'on' : ''} />
								))}
							</div>
							<p className="dash-hero-text">
								{doneMinis === 0
									? `${next.screens.length} short mini-lessons, then a 5-question quiz.`
									: doneMinis < next.screens.length
										? `${doneMinis} of ${next.screens.length} mini-lessons done.`
										: 'All mini-lessons done. The quiz is next.'}
								{next.xp ? ` Passing earns ${next.xp}\u00a0XP.` : ''}
							</p>
							<button type="button" className="btn dash-hero-btn" onClick={() => onOpenLesson(next.id)}>
								{doneMinis === 0 ? 'Start lesson' : doneMinis < next.screens.length ? 'Continue lesson' : 'Take the quiz'}
							</button>
						</>
					) : (
						<>
							<h2 className="dash-hero-title" id="dash-next">Every module is complete</h2>
							<p className="dash-hero-text">Put what you learned to work with your simulated portfolio.</p>
							<button type="button" className="btn dash-hero-btn" onClick={() => setPage('stocks')}>
								Go to stocks
							</button>
						</>
					)}
				</div>
				<div className="dash-hero-side">
					<ToastMeter level={level} xp={xp} xpCurrent={xpCurrent} xpNext={xpNext} isMaxLevel={isMaxLevel} />
					<p className="dash-hero-xp">
						{isMaxLevel ? `${xp} XP, top level` : <><strong>{xpNext - xp} XP</strong> to level {level + 1}</>}
					</p>
				</div>
			</section>
			<div className="dash-grid">
				<section className="dash-card" aria-labelledby="dash-quests">
					<div className="dash-card-head">
						<h3 className="dash-card-title" id="dash-quests">Daily quests</h3>
						{dailyQuestData?.dayKey && <span className="muted">New quests every day (UTC)</span>}
					</div>
					{dailyQuestLoading && <p className="muted">Loading today&apos;s quests…</p>}
					{dailyQuestError && <p role="alert" className="alert">{dailyQuestError}</p>}
					{questActivityError && <p role="alert" className="alert">{questActivityError}</p>}
					{questRewardNotice && (
						<p className="dash-quest-reward" role="status">
							{questRewardNotice}
						</p>
					)}
					{questClaimError && (
						<p className="alert" role="alert">
							{questClaimError}
						</p>
					)}
					{!dailyQuestLoading && !dailyQuestError && dailyQuestData?.quests?.length > 0 && (
						<ul className="dash-quest-list">
							{dailyQuestData.quests.map(quest => {
								const pct = Math.min(100, Math.round((quest.progress / Math.max(quest.target, 1)) * 100))
								return (
									<li key={quest.id} className={quest.rewarded ? 'dash-quest-item is-done' : 'dash-quest-item'}>
										<div className="dash-quest-heading">
											<strong>{quest.title}</strong>
											{quest.rewarded ? (
												<span className="chip ok">
													Claimed
												</span>
											) : quest.completed ? (
												<button
													type="button"
													className="btn small dash-quest-claim"
													disabled={claimingQuest !== null}
													onClick={() => handleClaimQuest(quest.id)}
												>
													{claimingQuest === quest.id
														? 'Claiming...'
														: `Claim +${quest.rewardXp} XP`}
												</button>
											) : (
												<span className="reward">
													+{quest.rewardXp} XP
												</span>
											)}
										</div>
										<p>{quest.description}</p>
										<div
											className="dash-quest-bar"
											role="progressbar"
											aria-valuenow={quest.progress}
											aria-valuemin={0}
											aria-valuemax={quest.target}
											aria-label={`${quest.title}: ${questProgressLabel(quest)}`}
										>
											<span style={{ width: `${pct}%` }} />
										</div>
										<div className="dash-quest-meta">
											<span>{questProgressLabel(quest)}</span>
											<span className={`dash-quest-difficulty ${quest.difficulty}`}>{quest.difficulty}</span>
										</div>
									</li>
								)
							})}
						</ul>
					)}
				</section>
				<section className="dash-card dash-money" aria-labelledby="dash-portfolio">
					<h3 className="dash-card-title" id="dash-portfolio">Your portfolio</h3>
					<p className="dash-portfolio-value num">{money(total)}</p>
					<p className="dash-portfolio-cash">
						<strong className="num">{money(cash)}</strong> cash ready to invest
					</p>
					<p className="muted">Simulated money. Earn more by finishing lessons and assignments.</p>
					<button type="button" className="btn ghost dash-money-btn" onClick={() => setPage('stocks')}>
						Open stocks
					</button>
				</section>
			</div>
			<section className="dash-card" aria-labelledby="dash-assigned">
				<div className="dash-card-head">
					<h3 className="dash-card-title" id="dash-assigned">Assigned by your teacher</h3>
					{assignments.length > 0 && <span className="muted">{openAssignments.length} to do</span>}
				</div>
				{assignmentsError && <p role="alert" className="alert">{assignmentsError}</p>}
				{!assignmentsError && assignments.length === 0 && (
					<p className="empty">Nothing assigned right now. Work your way through Lessons in the meantime.</p>
				)}
				{assignments.length > 0 && (
					<ul className="dash-assign-list">
						{assignments.map(assignment => {
							const status = assignmentStatus(assignment)
							return (
								<li key={assignment._id} className="dash-assign-item">
									<div className="dash-assign-info">
										<div className="dash-assign-top">
											<strong>{assignment.title}</strong>
											<span className={`chip ${status.tone}`}>{status.text}</span>
										</div>
										{assignment.instructions && <p>{assignment.instructions}</p>}
										<div className="dash-assign-meta">
											<span>{dueLabel(assignment.dueDate)}</span>
											<span className="reward">+{assignment.rewardXp || 0} XP</span>
											<span className="reward">+${((assignment.rewardCashCents || 0) / 100).toFixed(2)}</span>
										</div>
									</div>
									<button
										type="button"
										className={status.tone === 'next' ? 'btn small' : 'btn ghost small'}
										onClick={() => onOpenAssignment(assignment)}
									>
										{status.tone === 'next' ? 'Start' : 'Open'}
									</button>
								</li>
							)
						})}
					</ul>
				)}
			</section>
		</div>
	)
}