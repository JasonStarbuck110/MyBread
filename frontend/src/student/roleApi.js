async function request(path, token, options = {}) {
    const response = await fetch(`/api/auth/${path}`, {
        ...options,
        headers: {
            'Content-Type': 'application/json',
            ...options.headers,
            Authorization: `Bearer ${token}`
        }
    })

    const data = await response.json().catch(() => ({}))
    if (!response.ok) {
        throw new Error(
            data.error || 'Unable to process account role request.'
        )
    }

    return data
}

export function fetchRoleEligibility(token) {
    return request('role-eligibility', token, {
        cache: 'no-store'
    })
}

export function becomeTeacher(token) {
    return request('become-teacher', token, {
        method: 'POST',
        body: JSON.stringify({
            confirm: true
        })
    })
}

export function lockStudentRole(token) {
    return request('lock-student-role', token, {
        method: 'POST'
    })
}