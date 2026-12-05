import { getLevelInfo } from '../../shared/mockData'
import { useEffect, useState } from 'react'
import { fetchRoleEligibility, becomeTeacher } from '../roleApi'

export default function Account({ user, token, classes = [], xp, onJoin, onLogout }) {
	const { level } = getLevelInfo(xp)
	const [canBecomeTeacher, setCanBecomeTeacher] = useState(false)
	const [changingRole, setChangingRole] = useState(false)
	const [roleError, setRoleError] = useState('')

	useEffect(() => {
		var cancelled = false

		async function checkEligibility() {
			try {
				const data = await fetchRoleEligibility(token)
				if (!cancelled) {
					setCanBecomeTeacher(data.canBecomeTeacher === true)
				}
			} catch (error) {
				if (!cancelled) {
					setCanBecomeTeacher(false)
					console.error(error)
				}
			}
		}

		checkEligibility()

		return () => {
			cancelled = true
		}
	}, [token])

	async function handleRoleChange() {
		if (changingRole || !canBecomeTeacher) return

		const confirmed = window.confirm('Are you sure you want to become a Teacher?\n\n' + 'This change is permanent and cannot be reversed.')
		if (!confirmed) return

		setChangingRole(true)
		setRoleError('')

		try {
			await becomeTeacher(token)
			window.location.reload()
		} catch (error) {
			setRoleError(error.message)

			try {
				const data = await fetchRoleEligibility(token)
				setCanBecomeTeacher(data.canBecomeTeacher === true)
			} catch {
				setCanBecomeTeacher(false)
			}
		} finally {
			setChangingRole(false)
		}
	}

	return (
		<>
			<header className="page-head">
				<h1>Account</h1>
			</header>
			<section className="panel">
				<h3>Profile</h3>
				<dl className="profile">
					<dt>Name</dt>
					<dd>{user.name}</dd>
					<dt>Role</dt>
					<dd>Student</dd>
					<dt>Level</dt>
					<dd>Level {level}, {xp} XP</dd>
				</dl>
			</section>
			{canBecomeTeacher && (
    		<section className="panel">
				<h3>Change Account Role</h3>
				<p>
					Switch to a Teacher account to create classrooms,
					assign lessons, and monitor student progress.
				</p>
				<p className="loss">
					<strong>Warning:</strong> This is a permanent change.
					This option is only available during your first login
					and before beginning any student activities.
				</p>
				<button
					type="button"
					className="btn"
					disabled={changingRole}
					onClick={handleRoleChange}
				>
					{changingRole
						? 'Changing role...'
						: 'Switch to Teacher Account'}
				</button>
			</section>
		)}
		{roleError && (
			<p className="loss" role="alert">
				{roleError}
			</p>
		)}
			<section className="panel">
				<h3>My classes</h3>
				{classes.length === 0 ? (
					<p className="empty">You haven't joined a class yet. Ask your teacher for a class code.</p>
				) : (
					<ul className="list">
						{classes.map(classroom => (
							<li key={String(classroom._id || classroom.id)}>
								<strong>{classroom.name}</strong>
							</li>
						))}
					</ul>
				)}
				<div className="account-actions">
					<button className="btn" onClick={onJoin}>
						Join a class
					</button>
				</div>
			</section>
			<button className="btn danger" onClick={onLogout}>
				Log out
			</button>
		</>
	)
}