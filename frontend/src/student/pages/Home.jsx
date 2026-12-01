import { useEffect, useState } from 'react'
import LevelRing from '../components/LevelRing'
import { money } from '../data'
import { getLevelInfo } from '../../shared/mockData'
import { fetchDailyQuests } from '../questsApi'
import '../dashboard.css'

function assignmentStatus(assignment) {
	switch (assignment.completionStatus) {
		case 'rewarded':
			return 'Completed — reward claimed'
		case 'completed':
			return 'Completed — reward pending'
		case 'previously_completed':
			return 'Completed before assignment — reward not eligible'
		default:
			return 'Assigned'
	}
}

function questProgressLabel(quest) {
	if (quest.id.startsWith('invest-')) {
		return `${money(quest.progress / 100)} / ${money(quest.target / 100)} invested`
	}
	if (quest.id.startsWith('lesson-')) {
		return `${quest.progress} / ${quest.target} mini lessons`
	}
	return `${quest.progress} / ${quest.target} quizzes`
}

export default function Home({
	user,
	total,
	cash,
	xp,
	lessons,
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
	const next = lessons.find(l => l.status === 'next')
	const { level, xpCurrent, xpNext, isMaxLevel } = getLevelInfo(xp)
	const classNames = classes.map(cls => cls.name).filter(Boolean).join(' and ')

	useEffect(() => {
		let cancelled = false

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

	return (
		<div className="dash">
			<header className="dash-header">
				<div className="dash-header-text">
					<h1 className="dash-greeting">Good to see you, {user.name?.trim().split(/\s+/)[0] || 'Student'}</h1>
					{classNames && <p className="dash-classes">{classNames}</p>}
				</div>
				<button type="button" className="dash-btn" onClick={onJoin}>
					Join class
				</button>
			</header>

			<section className="dash-hero" aria-label="Learning progress">
				<div className="dash-hero-body">
					<h2 className="dash-hero-title">
						{isMaxLevel ? 'Maximum level reached' : `${xpNext - xp} XP to level ${level + 1}`}
					</h2>
					<p className="dash-hero-text">
						Finish "{next?.title ?? 'All lessons complete'}" to earn {next?.xp ?? 0} XP and move closer.
					</p>
					<button
						type="button"
						className="dash-btn"
						onClick={() => next && onOpenLesson(next.id)}
						disabled={!next}
					>
						Continue lesson
					</button>
				</div>
				<div className="dash-hero-side">
					<LevelRing
						level={level}
						xp={xp}
						xpCurrent={xpCurrent}
						xpNext={xpNext}
						isMaxLevel={isMaxLevel}
					/>
				</div>
			</section>

			<div className="dash-grid">
				<section className="dash-card">
					<h3 className="dash-card-title">Daily quests</h3>
					{dailyQuestLoading && <p className="dash-muted">Loading today&apos;s quests…</p>}
					{dailyQuestError && <p role="alert" className="dash-error">{dailyQuestError}</p>}
					{questActivityError && <p role="alert" className="dash-error">{questActivityError}</p>}
					{dailyQuestData?.newlyAwardedExp > 0 && (
						<p className="dash-quest-reward" role="status">
							You earned {dailyQuestData.newlyAwardedExp} XP from daily quests!
						</p>
					)}
					{!dailyQuestLoading && !dailyQuestError && dailyQuestData?.quests?.length > 0 && (
						<>
							<p className="dash-muted">Resets daily · {dailyQuestData.dayKey} (UTC)</p>
							<ul className="dash-quest-list">
								{dailyQuestData.quests.map(quest => (
									<li key={quest.id} className="dash-quest-item">
										<div className="dash-quest-heading">
											<strong>{quest.title}</strong>
											<span className={`dash-quest-difficulty ${quest.difficulty}`}>
												{quest.difficulty}
											</span>
										</div>
										<p>{quest.description}</p>
										<progress
											value={quest.progress}
											max={quest.target}
											aria-label={`${quest.title}: ${questProgressLabel(quest)}`}
										/>
										<div className="dash-quest-meta">
											<span>{questProgressLabel(quest)}</span>
											<strong>
												{quest.rewarded ? 'Reward claimed' : `+${quest.rewardXp} XP`}
											</strong>
										</div>
									</li>
								))}
							</ul>
						</>
					)}
				</section>

				<section className="dash-card">
					<h3 className="dash-card-title">Your portfolio</h3>
					<p className="dash-portfolio-value">{money(total)}</p>
					<p className="dash-portfolio-cash">{money(cash)} available to invest</p>
					<button
						type="button"
						className="dash-btn dash-btn-outline"
						onClick={() => setPage('stocks')}
					>
						Open stocks
					</button>
				</section>
			</div>

			<section className="dash-card dash-assigned">
				<h3 className="dash-card-title">Assigned</h3>
				{assignmentsError && (
					<p role="alert" className="dash-error">{assignmentsError}</p>
				)}
				{!assignmentsError && assignments.length === 0 && (
					<div className="dash-empty">
						<p>You have no assigned lessons yet.</p>
					</div>
				)}
				{assignments.length > 0 && (
					<ul className="dash-assign-list">
						{assignments.map(assignment => (
							<li key={assignment._id} className="dash-assign-item">
								<div className="dash-assign-info">
									<strong>{assignment.title}</strong>
									<span className="dash-assign-status">{assignmentStatus(assignment)}</span>
									<span>{assignment.instructions}</span>
									<span>
										Due {assignment.dueDate ? String(assignment.dueDate).slice(0, 10) : 'Not specified'}
										{' · '}
										{assignment.rewardXp || 0} XP
										{' + $'}
										{((assignment.rewardCashCents || 0) / 100).toFixed(2)}
									</span>
								</div>
								<button
									type="button"
									className="dash-btn dash-btn-outline dash-btn-small"
									onClick={() => onOpenAssignment(assignment)}
								>
									Open
								</button>
							</li>
						))}
					</ul>
				)}
			</section>
		</div>
	)
}