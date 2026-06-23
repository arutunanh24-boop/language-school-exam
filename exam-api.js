(() => {
    "use strict";

    const API_BASE = "https://web-basics-exam-gagashaggy.amvera.io";
    const API_KEY_STORAGE = "languageSchoolExamApiKey";
    const LOCAL_ORDERS_STORAGE = "languageSchoolExamLocalOrders";
    const PAGE_SIZE = 5;
    const REQUEST_TIMEOUT = 10000;

    const LEVEL_LABELS = {
        Beginner: "Начальный",
        Intermediate: "Средний",
        Advanced: "Продвинутый"
    };

    const HOLIDAYS = new Set([
        "2026-01-01",
        "2026-01-02",
        "2026-01-07",
        "2026-02-23",
        "2026-03-08",
        "2026-05-01",
        "2026-05-09",
        "2026-06-12",
        "2026-11-04"
    ]);

    const demoCourses = [
        {
            id: 101,
            name: "English for Career Growth",
            description: "Курс делового английского для переговоров, писем, презентаций и уверенного общения в международной команде.",
            teacher: "Anna Williams",
            level: "Intermediate",
            total_length: 10,
            week_length: 3,
            start_dates: [
                "2026-07-20T09:00:00",
                "2026-07-20T18:00:00",
                "2026-08-17T12:00:00"
            ],
            course_fee_per_hour: 650
        },
        {
            id: 102,
            name: "French Conversation Club",
            description: "Практика живого французского языка через обсуждения, короткие проекты и работу с произношением.",
            teacher: "Claire Moreau",
            level: "Beginner",
            total_length: 8,
            week_length: 2,
            start_dates: [
                "2026-07-25T10:00:00",
                "2026-08-22T18:30:00"
            ],
            course_fee_per_hour: 580
        },
        {
            id: 103,
            name: "Deutsch Intensiv A2",
            description: "Интенсивный немецкий для тех, кто хочет быстро перейти от базовой грамматики к уверенной речи.",
            teacher: "Markus Schneider",
            level: "Beginner",
            total_length: 6,
            week_length: 5,
            start_dates: [
                "2026-07-13T09:00:00",
                "2026-08-03T14:00:00"
            ],
            course_fee_per_hour: 720
        },
        {
            id: 104,
            name: "Spanish Travel Essentials",
            description: "Испанский для путешествий: аэропорт, отель, кафе, маршруты, покупки и дружелюбные разговоры.",
            teacher: "Sofia Garcia",
            level: "Beginner",
            total_length: 5,
            week_length: 2,
            start_dates: [
                "2026-07-18T11:00:00",
                "2026-08-15T17:00:00"
            ],
            course_fee_per_hour: 520
        },
        {
            id: 105,
            name: "Chinese Business Basics",
            description: "Основы китайского языка для делового общения, знакомства с партнерами и базового этикета.",
            teacher: "Li Wei",
            level: "Intermediate",
            total_length: 12,
            week_length: 3,
            start_dates: [
                "2026-09-01T09:30:00",
                "2026-09-01T19:00:00"
            ],
            course_fee_per_hour: 760
        },
        {
            id: 106,
            name: "Advanced IELTS Workshop",
            description: "Подготовка к IELTS Academic: письменная часть, speaking-практика и стратегии работы с заданиями.",
            teacher: "Michael Brown",
            level: "Advanced",
            total_length: 9,
            week_length: 4,
            start_dates: [
                "2026-07-27T12:00:00",
                "2026-08-24T18:00:00"
            ],
            course_fee_per_hour: 830
        }
    ];

    const demoTutors = [
        {
            id: 201,
            name: "Irina Petrova",
            work_experience: 7,
            languages_spoken: ["Russian", "English", "Spanish"],
            languages_offered: ["English", "Spanish"],
            language_level: "Advanced",
            price_per_hour: 950
        },
        {
            id: 202,
            name: "Pierre Laurent",
            work_experience: 5,
            languages_spoken: ["French", "English"],
            languages_offered: ["French"],
            language_level: "Intermediate",
            price_per_hour: 820
        },
        {
            id: 203,
            name: "Elena Sokolova",
            work_experience: 3,
            languages_spoken: ["Russian", "German", "English"],
            languages_offered: ["German"],
            language_level: "Beginner",
            price_per_hour: 700
        },
        {
            id: 204,
            name: "Carlos Ramos",
            work_experience: 9,
            languages_spoken: ["Spanish", "English", "Russian"],
            languages_offered: ["Spanish", "English"],
            language_level: "Advanced",
            price_per_hour: 1100
        },
        {
            id: 205,
            name: "Chen Yu",
            work_experience: 6,
            languages_spoken: ["Chinese", "English"],
            languages_offered: ["Chinese"],
            language_level: "Intermediate",
            price_per_hour: 1200
        },
        {
            id: 206,
            name: "Maria Volkova",
            work_experience: 4,
            languages_spoken: ["Russian", "English", "Italian"],
            languages_offered: ["Italian", "English"],
            language_level: "Beginner",
            price_per_hour: 760
        }
    ];

    const state = {
        courses: [],
        tutors: []
    };

    function getApiKey() {
        return localStorage.getItem(API_KEY_STORAGE) || "";
    }

    function saveApiKey(value) {
        localStorage.setItem(API_KEY_STORAGE, value.trim());
    }

    function buildUrl(path, params = {}) {
        const url = new URL(path, API_BASE);
        const apiKey = getApiKey();

        if (apiKey) {
            url.searchParams.set("api_key", apiKey);
        }

        Object.entries(params).forEach(([key, value]) => {
            if (value !== undefined && value !== null && value !== "") {
                url.searchParams.set(key, value);
            }
        });

        return url.toString();
    }

    function isNetworkError(error) {
        return error.name === "AbortError"
            || error.name === "TypeError"
            || /network|fetch|abort|failed/i.test(error.message);
    }

    async function requestJson(path, options = {}) {
        if (options.requireKey && !getApiKey()) {
            throw new Error("Введите API key перед работой с заявками.");
        }

        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT);
        const fetchOptions = {
            method: options.method || "GET",
            headers: {},
            signal: controller.signal
        };

        if (options.body) {
            fetchOptions.headers["Content-Type"] = "application/json";
            fetchOptions.body = JSON.stringify(options.body);
        }

        try {
            const response = await fetch(buildUrl(path), fetchOptions);
            const contentType = response.headers.get("content-type") || "";
            const data = contentType.includes("application/json")
                ? await response.json()
                : await response.text();

            if (!response.ok || data.error) {
                const message = data.error || data.message || "Сервер вернул ошибку.";
                throw new Error(message);
            }

            return data;
        } finally {
            clearTimeout(timer);
        }
    }

    function readLocalOrders() {
        try {
            return JSON.parse(localStorage.getItem(LOCAL_ORDERS_STORAGE) || "[]");
        } catch {
            return [];
        }
    }

    function writeLocalOrders(orders) {
        localStorage.setItem(LOCAL_ORDERS_STORAGE, JSON.stringify(orders));
    }

    function makeLocalOrder(payload) {
        const orders = readLocalOrders();
        const order = {
            ...payload,
            id: Date.now(),
            student_id: 1,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
            is_local: true
        };
        orders.unshift(order);
        writeLocalOrders(orders);
        return order;
    }

    async function fetchCourses() {
        try {
            const courses = await requestJson("/api/courses");
            return { items: courses, fallback: false };
        } catch (error) {
            return { items: demoCourses, fallback: true, error };
        }
    }

    async function fetchTutors() {
        try {
            const tutors = await requestJson("/api/tutors");
            return { items: tutors, fallback: false };
        } catch (error) {
            return { items: demoTutors, fallback: true, error };
        }
    }

    async function fetchOrders() {
        try {
            const orders = await requestJson("/api/orders", { requireKey: true });
            return { items: orders, fallback: false };
        } catch (error) {
            if (isNetworkError(error) && getApiKey()) {
                return { items: readLocalOrders(), fallback: true, error };
            }
            throw error;
        }
    }

    async function createOrder(payload) {
        try {
            return await requestJson("/api/orders", {
                method: "POST",
                requireKey: true,
                body: payload
            });
        } catch (error) {
            if (isNetworkError(error) && getApiKey()) {
                return makeLocalOrder(payload);
            }
            throw error;
        }
    }

    async function updateOrder(orderId, payload) {
        try {
            return await requestJson(`/api/orders/${orderId}`, {
                method: "PUT",
                requireKey: true,
                body: payload
            });
        } catch (error) {
            const orders = readLocalOrders();
            const index = orders.findIndex((order) => Number(order.id) === Number(orderId));
            if (isNetworkError(error) && index !== -1 && getApiKey()) {
                orders[index] = {
                    ...orders[index],
                    ...payload,
                    updated_at: new Date().toISOString(),
                    is_local: true
                };
                writeLocalOrders(orders);
                return orders[index];
            }
            throw error;
        }
    }

    async function deleteOrder(orderId) {
        try {
            return await requestJson(`/api/orders/${orderId}`, {
                method: "DELETE",
                requireKey: true
            });
        } catch (error) {
            const orders = readLocalOrders();
            const nextOrders = orders.filter((order) => Number(order.id) !== Number(orderId));
            if (isNetworkError(error) && nextOrders.length !== orders.length && getApiKey()) {
                writeLocalOrders(nextOrders);
                return { id: orderId };
            }
            throw error;
        }
    }

    function showAlert(message, type = "success") {
        const alerts = document.getElementById("alerts");

        if (!alerts) {
            return;
        }

        const alert = document.createElement("div");
        alert.className = `alert alert-${type} alert-dismissible fade show shadow-sm`;
        alert.setAttribute("role", "alert");
        alert.innerHTML = `
            <div>${message}</div>
            <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Закрыть"></button>
        `;
        alerts.append(alert);

        setTimeout(() => {
            const bootstrapAlert = bootstrap.Alert.getOrCreateInstance(alert);
            bootstrapAlert.close();
        }, 5000);
    }

    function setupApiKeyForm() {
        const input = document.getElementById("api-key");
        const button = document.getElementById("save-api-key");

        if (!input || !button) {
            return;
        }

        input.value = getApiKey();
        button.addEventListener("click", () => {
            saveApiKey(input.value);
            showAlert("API key сохранён. Теперь можно работать с заявками.", "success");
        });
    }

    function levelLabel(level) {
        return LEVEL_LABELS[level] || level || "Не указан";
    }

    function formatMoney(value) {
        return `${Math.round(Number(value) || 0).toLocaleString("ru-RU")} ₽`;
    }

    function formatDate(dateValue) {
        if (!dateValue) {
            return "Дата не указана";
        }

        const date = new Date(`${dateValue}T00:00:00`);
        return date.toLocaleDateString("ru-RU");
    }

    function formatDateTime(dateValue) {
        if (!dateValue) {
            return "Дата не указана";
        }

        return new Date(dateValue).toLocaleString("ru-RU", {
            day: "2-digit",
            month: "2-digit",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit"
        });
    }

    function splitDateTime(value) {
        const [date, timePart = "09:00:00"] = String(value).split("T");
        return {
            date,
            time: timePart.slice(0, 5)
        };
    }

    function uniqueCourseDates(course) {
        return [...new Set((course.start_dates || []).map((item) => splitDateTime(item).date))];
    }

    function courseTimesForDate(course, date) {
        return (course.start_dates || [])
            .map(splitDateTime)
            .filter((item) => item.date === date)
            .map((item) => item.time);
    }

    function addHours(time, hours) {
        const [hour, minute] = time.split(":").map(Number);
        const result = new Date(2000, 0, 1, hour, minute);
        result.setHours(result.getHours() + Number(hours || 0));
        return result.toTimeString().slice(0, 5);
    }

    function addWeeks(dateValue, weeks) {
        const date = new Date(`${dateValue}T00:00:00`);
        date.setDate(date.getDate() + Number(weeks || 0) * 7);
        return date.toISOString().slice(0, 10);
    }

    function daysBeforeStart(dateValue) {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const start = new Date(`${dateValue}T00:00:00`);
        return Math.floor((start - today) / 86400000);
    }

    function isWeekendOrHoliday(dateValue) {
        const date = new Date(`${dateValue}T00:00:00`);
        const day = date.getDay();
        return day === 0 || day === 6 || HOLIDAYS.has(dateValue);
    }

    function getAutoOptions(course, dateValue, persons) {
        return {
            early_registration: daysBeforeStart(dateValue) >= 30,
            group_enrollment: Number(persons) >= 5,
            intensive_course: Number(course?.week_length || 0) >= 5
        };
    }

    function applyCourseOptions(total, course, persons, options) {
        let result = total;

        if (options.early_registration) {
            result *= 0.9;
        }

        if (options.group_enrollment) {
            result *= 0.85;
        }

        if (options.intensive_course) {
            result *= 1.2;
        }

        if (options.supplementary) {
            result += 2000 * persons;
        }

        if (options.personalized) {
            result += 1500 * Number(course.total_length || 0);
        }

        if (options.excursions) {
            result *= 1.25;
        }

        if (options.assessment) {
            result += 300;
        }

        if (options.interactive) {
            result *= 1.5;
        }

        return Math.round(result);
    }

    function calculateCoursePrice(course, dateValue, timeValue, persons, userOptions = {}) {
        const people = Number(persons) || 1;
        const durationInHours = Number(course.total_length || 0) * Number(course.week_length || 0);
        const hour = Number(String(timeValue || "00:00").slice(0, 2));
        const weekendMultiplier = isWeekendOrHoliday(dateValue) ? 1.5 : 1;
        const morningSurcharge = hour >= 9 && hour < 12 ? 400 : 0;
        const eveningSurcharge = hour >= 18 && hour < 20 ? 1000 : 0;
        const autoOptions = getAutoOptions(course, dateValue, people);
        const options = { ...autoOptions, ...userOptions };
        const base = (
            (Number(course.course_fee_per_hour || 0) * durationInHours * weekendMultiplier)
            + morningSurcharge
            + eveningSurcharge
        ) * people;

        return {
            price: applyCourseOptions(base, course, people, options),
            duration: durationInHours,
            options,
            details: {
                durationInHours,
                weekendMultiplier,
                morningSurcharge,
                eveningSurcharge
            }
        };
    }

    function calculateTutorPrice(tutor, duration, persons) {
        const hours = Number(duration) || 1;
        const people = Number(persons) || 1;

        return {
            price: Number(tutor.price_per_hour || 0) * hours * people,
            duration: hours,
            options: {
                early_registration: false,
                group_enrollment: people >= 5,
                intensive_course: false
            }
        };
    }

    function findCourse(id) {
        return state.courses.find((course) => Number(course.id) === Number(id));
    }

    function findTutor(id) {
        return state.tutors.find((tutor) => Number(tutor.id) === Number(id));
    }

    function getOrderEntity(order) {
        if (Number(order.course_id) > 0) {
            return {
                type: "course",
                title: findCourse(order.course_id)?.name || `Курс #${order.course_id}`,
                subtitle: findCourse(order.course_id)?.teacher || "Преподаватель не указан",
                description: findCourse(order.course_id)?.description || "Описание курса недоступно."
            };
        }

        return {
            type: "tutor",
            title: findTutor(order.tutor_id)?.name || `Репетитор #${order.tutor_id}`,
            subtitle: "Индивидуальное занятие",
            description: findTutor(order.tutor_id)
                ? `Опыт: ${findTutor(order.tutor_id).work_experience} лет, ставка: ${formatMoney(findTutor(order.tutor_id).price_per_hour)} в час.`
                : "Информация о репетиторе недоступна."
        };
    }

    function paginate(items, page, pageSize = PAGE_SIZE) {
        const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
        const currentPage = Math.min(Math.max(1, page), totalPages);
        const start = (currentPage - 1) * pageSize;

        return {
            page: currentPage,
            totalPages,
            items: items.slice(start, start + pageSize)
        };
    }

    window.ExamApi = {
        API_BASE,
        PAGE_SIZE,
        state,
        setupApiKeyForm,
        showAlert,
        getApiKey,
        saveApiKey,
        fetchCourses,
        fetchTutors,
        fetchOrders,
        createOrder,
        updateOrder,
        deleteOrder,
        levelLabel,
        formatMoney,
        formatDate,
        formatDateTime,
        splitDateTime,
        uniqueCourseDates,
        courseTimesForDate,
        addHours,
        addWeeks,
        calculateCoursePrice,
        calculateTutorPrice,
        getAutoOptions,
        findCourse,
        findTutor,
        getOrderEntity,
        paginate
    };
})();
