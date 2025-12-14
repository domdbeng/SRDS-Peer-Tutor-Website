### authentication
name 
email (google login)

### students
{
  name,
  email,
  created_at,
  past_sessions: []
}

### tutors
/tutors/{id}
{
  name,
  email,
  subjects: ["Math", "English", "computer science"],
  availability: {
    Mon: ["A", "B"],
    Tue: ["A"],
    Wed: [],
    Thu: ["C"],
    Fri: ["A", "D"]
  },
}

/tutors/{id}/analytics 
/tutors/{id}/analytics/summary
{
  totalCompletedSessions: 42,
  subjectsCount: {
    Math: 20,
    English: 15,
    ComputerScience: 7
  },
  lastUpdated: Timestamp
}


### sessions
/sessions/{sessionId}
{
  student_id,
  tutor_id,
  subject,
  day,
  block,
  status: "pending" | "accepted" | "past" | "cancelled",
  google_event_id
}

if cancelled {
    delete session
}

### collections
/users
/users/{userId}
    role: "student" | "tutor"
    email
    name
    photoURL
    createdAt
    lastLogin

/tutors
/tutors/{tutorId}
    name
    email
    role
    subjects: ["math", "physics", ...]
    /tutors/{tutorId}
    dayAvailability: {
        Monday:    ["A", "D", "I"],
        Tuesday:   ["I", "D", "A", "B"],
        ...
    }
    rating
    numReviews
    verified 
    createdAt
/tutors/{id}/meetings/pending/{meetingId}
/tutors/{id}/meetings/accepted/{meetingId}
/tutors/{id}/meetings/past/{meetingId}

/students
/students/{studentId}
    name
    email
    role
/students/{id}/meetings/pending/{meetingId}
/students/{id}/meetings/accepted/{meetingId}
/students/{id}/meetings/past/{meetingId}

/sessions
/sessions/{sessionId}
    sessionId
    studentId
    tutorId
    subject
    day: "Monday"
    block: "A"
    status: "pending" | "accepted" | "cancelled" | "completed"
    googleCalendarEventId
    createdAt
    updatedAt

/timeBlocks
{
  "A": { "start": "08:00", "end": "08:45" },
  "B": { "start": "08:50", "end": "09:35" },
  "C": { "start": "09:40", "end": "10:25" },
  "D": { "start": "10:30", "end": "11:15" },
  "E": { "start": "12:00", "end": "12:45" },
  "F": { "start": "13:00", "end": "13:45" },
  "G": { "start": "13:50", "end": "14:35" },
  "H": { "start": "15:00", "end": "15:45" }
}

