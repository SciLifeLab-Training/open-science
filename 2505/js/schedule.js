document.addEventListener("DOMContentLoaded", function () {

    // ==================================================================
    // Schedule day navigation
    // ==================================================================

    const schedule = document.querySelector(".course-schedule");

    if (schedule) {

        const buttons = schedule.querySelectorAll(
            ".course-schedule-day-link"
        );

        const days = schedule.querySelectorAll(
            ".course-schedule-day"
        );

        function showDay(dayId) {

            days.forEach(function (day) {

                day.classList.toggle(
                    "is-active",
                    day.id === dayId
                );

            });

            buttons.forEach(function (button) {

                button.classList.toggle(
                    "is-active",
                    button.dataset.day === dayId
                );

            });

        }

        buttons.forEach(function (button) {

            button.addEventListener("click", function (event) {

                event.preventDefault();

                showDay(button.dataset.day);

            });

        });

        if (days.length) {
            showDay(days[0].id);
        }

    }


    // ==================================================================
    // Upcoming event
    // ==================================================================

    const upcoming = document.querySelector(".course-upcoming");

    if (!upcoming) {
        return;
    }

    const events = JSON.parse(
        upcoming.dataset.events
    );

    const card = upcoming.querySelector(
        ".course-upcoming-card"
    );

    const dayGroup = upcoming.querySelector(
        ".course-upcoming-weekday"
    );

    const dayNumber = upcoming.querySelector(
        ".course-upcoming-date"
    );

    const month = upcoming.querySelector(
        ".course-upcoming-month"
    );

    const time = upcoming.querySelector(
        ".course-upcoming-time"
    );

    const type = upcoming.querySelector(
        ".course-upcoming-type"
    );

    const title = upcoming.querySelector(
        ".course-upcoming-title"
    );

    const speaker = upcoming.querySelector(
        ".course-upcoming-speaker"
    );

    const location = upcoming.querySelector(
        ".course-upcoming-location"
    );

    const countdown = upcoming.querySelector(
        ".course-upcoming-countdown"
    );

    const label = document.querySelector(
        ".course-upcoming-label"
    );


    // ------------------------------------------------------------------
    // Month abbreviations
    // ------------------------------------------------------------------

    const MONTHS = [
        "JAN", "FEB", "MAR", "APR",
        "MAY", "JUN", "JUL", "AUG",
        "SEP", "OCT", "NOV", "DEC"
    ];


    // ------------------------------------------------------------------
    // Find the event to show
    //
    // An event that starts and ends on different days is a period,
    // such as self-study. The card shows, in this order:
    //
    // 1. a session that is happening now;
    // 2. a period that is happening now, unless a session takes place
    //    later today (on the day of a session, the session is shown);
    // 3. the next event that has not started yet, session or period.
    //
    // An event stays on the card until its END time.
    // ------------------------------------------------------------------

    function isHappening(event, now) {

        return new Date(event.start) <= now && now < new Date(event.end);

    }

    function sameDay(a, b) {

        return a.getFullYear() === b.getFullYear()
            && a.getMonth() === b.getMonth()
            && a.getDate() === b.getDate();

    }

    function getUpcomingEvent() {

        const now = new Date();

        const remaining = events.filter(function (event) {
            return new Date(event.end) > now;
        });

        const sessions = remaining.filter(function (event) {
            return !event.period;
        });

        const currentSession = sessions.find(function (event) {
            return isHappening(event, now);
        });

        if (currentSession) {
            return currentSession;
        }

        const sessionToday = sessions.find(function (event) {
            return sameDay(new Date(event.start), now);
        });

        const currentPeriod = remaining.find(function (event) {
            return event.period && isHappening(event, now);
        });

        if (currentPeriod && !sessionToday) {
            return currentPeriod;
        }

        return remaining.find(function (event) {
            return new Date(event.start) > now;
        }) || currentPeriod;

    }


    // ------------------------------------------------------------------
    // Format a duration, e.g. "12d 3h", "2h 15m" or "40m"
    // ------------------------------------------------------------------

    function formatDuration(milliseconds) {

        const totalMinutes = Math.ceil(
            milliseconds / 60000
        );

        const days = Math.floor(
            totalMinutes / (60 * 24)
        );

        const hours = Math.floor(
            (totalMinutes % (60 * 24)) / 60
        );

        const minutes = totalMinutes % 60;

        if (days > 0) {
            return hours > 0 ? `${days}d ${hours}h` : `${days}d`;
        }

        if (hours > 0) {
            return minutes > 0 ? `${hours}h ${minutes}m` : `${hours}h`;
        }

        return `${minutes}m`;
    }


    // ------------------------------------------------------------------
    // Format countdown
    // ------------------------------------------------------------------

    function formatCountdown(event) {

        const now = new Date();
        const start = new Date(event.start);
        const end = new Date(event.end);

        // Event is currently happening.
        if (now >= start && now < end) {
            return `Ends in ${formatDuration(end - now)}`;
        }

        // Event has not started yet.
        if (start - now < 60000) {
            return "Starting now";
        }

        return `Starts in ${formatDuration(start - now)}`;
    }


    // ------------------------------------------------------------------
    // Display an event
    // ------------------------------------------------------------------

    function showUpcomingEvent(event) {

        const start = new Date(event.start);
        const end = new Date(event.end);

        const group = event.group.toUpperCase();

        const day = start.getDate()
            .toString()
            .padStart(2, "0");

        const monthName = MONTHS[start.getMonth()];

        const startTime = start.toLocaleTimeString(
            [],
            {
                hour: "2-digit",
                minute: "2-digit",
                hour12: false
            }
        );

        const endTime = end.toLocaleTimeString(
            [],
            {
                hour: "2-digit",
                minute: "2-digit",
                hour12: false
            }
        );


        // Day information

        dayGroup.textContent = group;
        dayNumber.textContent = day;
        month.textContent = monthName;


        // Label: "Happening now" while the event is on.

        if (label) {
            label.textContent = isHappening(event, new Date())
                ? "HAPPENING NOW"
                : "NEXT UP";
        }


        // Time, or dates for a period

        if (event.period) {

            const shortDate = function (date) {
                const name = MONTHS[date.getMonth()];
                return name.charAt(0) + name.slice(1).toLowerCase()
                    + " " + date.getDate();
            };

            time.textContent =
                `${shortDate(start)} – ${shortDate(end)}`;

        } else {

            time.textContent =
                `${startTime}–${endTime}`;

        }


        // Event type

        const eventTypeClass =
            event.type
                .toLowerCase()
                .replace(/_/g, "-");

        type.textContent =
            event.type
                .replace(/_/g, " ")
                .replace(/\b\w/g, function (letter) {
                    return letter.toUpperCase();
                });

        type.className =
            `course-upcoming-type course-type-${eventTypeClass}`;

    // ------------------------------------------------------------------
    // Title
    // ------------------------------------------------------------------

    if (event.content) {

        title.innerHTML =
            `<a href="${event.content}">${event.title}</a>`;

    } else {

        title.textContent = event.title;

    }

        // Speaker

        if (event.people && event.people.length) {

            speaker.innerHTML =
                `<i class="bi bi-person"></i>` +
                event.people.join(", ");

            speaker.style.display = "";

        } else {

            speaker.innerHTML = "";
            speaker.style.display = "none";

        }


        // Location

        if (event.location) {

            location.innerHTML =
                `<i class="bi bi-geo-alt"></i>` +
                event.location;

            location.style.display = "";

        } else {

            location.innerHTML = "";
            location.style.display = "none";

        }


        // Countdown

        countdown.textContent =
            formatCountdown(event);
    }


    // ------------------------------------------------------------------
    // Update upcoming event
    // ------------------------------------------------------------------

    function updateUpcoming() {

        const event = getUpcomingEvent();

        if (!event) {

            const section = document.querySelector(
                ".course-upcoming-section"
            );

            if (section) {

                section.remove(); 
                };

            return;

        }

        showUpcomingEvent(event);
    }


    // ------------------------------------------------------------------
    // Initial update
    // ------------------------------------------------------------------

    updateUpcoming();


    // ------------------------------------------------------------------
    // Keep countdown updated
    //
    // Checking every second means the card will automatically switch
    // to the next event when the current event ends.
    // ------------------------------------------------------------------

    setInterval(
        updateUpcoming,
        1000
    );

});
