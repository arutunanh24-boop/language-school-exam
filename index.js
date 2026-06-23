(() => {
    "use strict";

    let courses = [];
    let tutors = [];
    let coursePage = 1;
    let selectedTutorId = null;

    const resources = [
        {
            id: "library",
            type: "library",
            name: "Библиотека иностранной литературы",
            address: "ул. Николоямская, 1",
            hours: "10:00 - 21:00",
            contacts: "+7 (495) 915-36-21",
            description: "Книги, разговорные клубы и лекции на иностранных языках.",
            x: 34,
            y: 42
        },
        {
            id: "club",
            type: "club",
            name: "Language Exchange Cafe",
            address: "ул. Покровка, 17",
            hours: "12:00 - 23:00",
            contacts: "hello@language-cafe.example",
            description: "Разговорные встречи для английского, испанского и французского.",
            x: 58,
            y: 35
        },
        {
            id: "center",
            type: "center",
            name: "Культурный центр Lingua",
            address: "ул. Арбат, 24",
            hours: "09:00 - 20:00",
            contacts: "+7 (495) 000-11-22",
            description: "Кинопоказы, лекции и тематические занятия с носителями языка.",
            x: 45,
            y: 60
        },
        {
            id: "private",
            type: "private",
            name: "Частная школа Polyglot Lab",
            address: "Ленинский проспект, 32",
            hours: "08:00 - 22:00",
            contacts: "info@polyglot-lab.example",
            description: "Интенсивные курсы, подготовка к экзаменам и корпоративные программы.",
            x: 70,
            y: 68
        }
    ];

    function byId(id) {
        return document.getElementById(id);
    }

    function fillSelect(select, values, placeholder) {
        select.innerHTML = `<option value="">${placeholder}</option>`;
        values.forEach((value) => {
            const option = document.createElement("option");
            option.value = value;
            option.textContent = ExamApi.levelLabel(value);
            select.append(option);
        });
    }

    function fillLanguageSelect() {
        const languages = [...new Set(tutors.flatMap((tutor) => tutor.languages_offered || []))].sort();
        const select = byId("tutor-language");
        select.innerHTML = '<option value="">Все языки</option>';
        languages.forEach((language) => {
            const option = document.createElement("option");
            option.value = language;
            option.textContent = language;
            select.append(option);
        });
    }

    function renderPagination(container, totalPages, currentPage, onChange) {
        container.innerHTML = "";

        if (totalPages <= 1) {
            return;
        }

        const list = document.createElement("ul");
        list.className = "pagination mb-0";

        for (let page = 1; page <= totalPages; page += 1) {
            const item = document.createElement("li");
            item.className = `page-item ${page === currentPage ? "active" : ""}`;
            const button = document.createElement("button");
            button.className = "page-link";
            button.type = "button";
            button.textContent = page;
            button.addEventListener("click", () => onChange(page));
            item.append(button);
            list.append(item);
        }

        container.append(list);
    }

    function filteredCourses() {
        const search = byId("course-search").value.trim().toLowerCase();
        const level = byId("course-level").value;

        return courses.filter((course) => {
            const text = `${course.name} ${course.description} ${course.teacher}`.toLowerCase();
            const matchesSearch = !search || text.includes(search);
            const matchesLevel = !level || course.level === level;
            return matchesSearch && matchesLevel;
        });
    }

    function renderCourses() {
        const body = byId("courses-body");
        const pagination = byId("courses-pagination");
        const items = filteredCourses();
        const pageData = ExamApi.paginate(items, coursePage);
        coursePage = pageData.page;
        body.innerHTML = "";

        if (!pageData.items.length) {
            body.innerHTML = '<tr><td colspan="6" class="text-center text-muted py-4">Курсы не найдены.</td></tr>';
            pagination.innerHTML = "";
            return;
        }

        pageData.items.forEach((course) => {
            const row = document.createElement("tr");
            row.innerHTML = `
                <td>
                    <strong>${course.name}</strong>
                    <div class="small text-muted course-description" title="${course.description}">
                        ${course.description}
                    </div>
                </td>
                <td>${ExamApi.levelLabel(course.level)}</td>
                <td>${course.teacher}</td>
                <td>${course.total_length} нед., ${course.week_length} ч/нед.</td>
                <td>${ExamApi.formatMoney(course.course_fee_per_hour)}/час</td>
                <td>
                    <button class="btn btn-success btn-sm" type="button" data-course-id="${course.id}">
                        Подать заявку
                    </button>
                </td>
            `;
            body.append(row);
        });

        renderPagination(pagination, pageData.totalPages, pageData.page, (page) => {
            coursePage = page;
            renderCourses();
        });
    }

    function filteredTutors() {
        const language = byId("tutor-language").value;
        const level = byId("tutor-level").value;
        const minExperience = Number(byId("tutor-experience").value || 0);

        return tutors.filter((tutor) => {
            const matchesLanguage = !language || (tutor.languages_offered || []).includes(language);
            const matchesLevel = !level || tutor.language_level === level;
            const matchesExperience = !minExperience || Number(tutor.work_experience) >= minExperience;
            return matchesLanguage && matchesLevel && matchesExperience;
        });
    }

    function tutorInitials(name) {
        return String(name)
            .split(" ")
            .map((part) => part[0])
            .join("")
            .slice(0, 2)
            .toUpperCase();
    }

    function renderTutors() {
        const body = byId("tutors-body");
        const selectedButton = byId("order-selected-tutor");
        const items = filteredTutors();
        body.innerHTML = "";

        if (!items.length) {
            body.innerHTML = '<tr><td colspan="7" class="text-center text-muted py-4">Репетиторы не найдены.</td></tr>';
            selectedButton.disabled = true;
            return;
        }

        items.forEach((tutor) => {
            const selected = Number(tutor.id) === Number(selectedTutorId);
            const row = document.createElement("tr");
            row.className = selected ? "table-success" : "";
            row.innerHTML = `
                <td>
                    <div class="avatar-placeholder">${tutorInitials(tutor.name)}</div>
                </td>
                <td><strong>${tutor.name}</strong></td>
                <td>${ExamApi.levelLabel(tutor.language_level)}</td>
                <td>${(tutor.languages_spoken || []).join(", ")}</td>
                <td>${tutor.work_experience}</td>
                <td>${ExamApi.formatMoney(tutor.price_per_hour)}/час</td>
                <td>
                    <div class="d-flex flex-wrap gap-2">
                        <button class="btn btn-outline-success btn-sm" type="button" data-select-tutor="${tutor.id}">
                            Выбрать
                        </button>
                        <button class="btn btn-success btn-sm" type="button" data-order-tutor="${tutor.id}">
                            Заявка
                        </button>
                    </div>
                </td>
            `;
            body.append(row);
        });

        selectedButton.disabled = !selectedTutorId;
    }

    function renderResources() {
        const type = byId("resource-filter").value;
        const list = byId("resource-list");
        const map = byId("resource-map");
        const visibleResources = resources.filter((resource) => !type || resource.type === type);

        list.innerHTML = "";
        map.querySelectorAll(".resource-marker").forEach((marker) => marker.remove());

        visibleResources.forEach((resource) => {
            const marker = document.createElement("button");
            marker.className = "resource-marker";
            marker.type = "button";
            marker.style.left = `${resource.x}%`;
            marker.style.top = `${resource.y}%`;
            marker.title = resource.name;
            marker.textContent = "•";
            map.append(marker);

            const item = document.createElement("article");
            item.className = "resource-item";
            item.innerHTML = `
                <h3>${resource.name}</h3>
                <p>${resource.address}</p>
                <p>${resource.hours}</p>
                <p>${resource.contacts}</p>
                <p>${resource.description}</p>
            `;
            list.append(item);
        });
    }

    function setupEvents() {
        byId("course-search").addEventListener("input", () => {
            coursePage = 1;
            renderCourses();
        });
        byId("course-level").addEventListener("change", () => {
            coursePage = 1;
            renderCourses();
        });
        byId("courses-body").addEventListener("click", (event) => {
            const button = event.target.closest("[data-course-id]");

            if (!button) {
                return;
            }

            const course = courses.find((item) => Number(item.id) === Number(button.dataset.courseId));
            ExamOrderModal.openForCourse(course);
        });
        ["tutor-language", "tutor-level", "tutor-experience"].forEach((id) => {
            byId(id).addEventListener("input", renderTutors);
        });
        byId("tutors-body").addEventListener("click", (event) => {
            const selectButton = event.target.closest("[data-select-tutor]");
            const orderButton = event.target.closest("[data-order-tutor]");

            if (selectButton) {
                selectedTutorId = Number(selectButton.dataset.selectTutor);
                renderTutors();
                return;
            }

            if (orderButton) {
                selectedTutorId = Number(orderButton.dataset.orderTutor);
                const tutor = tutors.find((item) => Number(item.id) === selectedTutorId);
                renderTutors();
                ExamOrderModal.openForTutor(tutor);
            }
        });
        byId("order-selected-tutor").addEventListener("click", () => {
            const tutor = tutors.find((item) => Number(item.id) === Number(selectedTutorId));

            if (tutor) {
                ExamOrderModal.openForTutor(tutor);
            }
        });
        byId("resource-filter").addEventListener("change", renderResources);
    }

    async function loadPageData() {
        byId("courses-body").innerHTML = '<tr><td colspan="6" class="text-center py-4">Загружаем курсы...</td></tr>';
        byId("tutors-body").innerHTML = '<tr><td colspan="7" class="text-center py-4">Загружаем репетиторов...</td></tr>';

        const [courseResult, tutorResult] = await Promise.all([
            ExamApi.fetchCourses(),
            ExamApi.fetchTutors()
        ]);

        courses = courseResult.items;
        tutors = tutorResult.items;
        ExamApi.state.courses = courses;
        ExamApi.state.tutors = tutors;

        if (courseResult.fallback || tutorResult.fallback) {
            ExamApi.showAlert("API сейчас не отвечает. Для демонстрации загружены локальные данные.", "warning");
        }

        const levels = [...new Set(courses.map((course) => course.level))].sort();
        fillSelect(byId("course-level"), levels, "Все уровни");
        fillSelect(byId("tutor-level"), [...new Set(tutors.map((tutor) => tutor.language_level))].sort(), "Все уровни");
        fillLanguageSelect();
        renderCourses();
        renderTutors();
    }

    document.addEventListener("DOMContentLoaded", () => {
        ExamApi.setupApiKeyForm();
        ExamOrderModal.init();
        setupEvents();
        renderResources();
        loadPageData();
    });
})();
