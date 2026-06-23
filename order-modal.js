(() => {
    "use strict";

    const tutorTimes = ["09:00", "10:00", "12:00", "14:00", "16:00", "18:00", "19:00"];
    let modal;
    let onSavedCallback = () => {};
    let current = null;
    let elements = {};

    function byId(id) {
        return document.getElementById(id);
    }

    function setVisible(element, visible) {
        element.classList.toggle("d-none", !visible);
    }

    function optionCheckboxes() {
        return [...document.querySelectorAll("[data-order-option]")];
    }

    function getUserOptions() {
        return optionCheckboxes().reduce((options, checkbox) => {
            options[checkbox.dataset.orderOption] = checkbox.checked;
            return options;
        }, {});
    }

    function setUserOptions(order = {}) {
        optionCheckboxes().forEach((checkbox) => {
            checkbox.checked = Boolean(order[checkbox.dataset.orderOption]);
        });
    }

    function resetForm() {
        elements.form.reset();
        setUserOptions({});
        elements.totalPrice.textContent = "0 ₽";
        elements.autoOptions.innerHTML = "";
        elements.timeSelect.innerHTML = '<option value="">Сначала выберите дату</option>';
        elements.timeSelect.disabled = true;
    }

    function setTimeOptions(times, selectedTime = "") {
        elements.timeSelect.innerHTML = '<option value="">Выберите время</option>';

        times.forEach((time) => {
            const option = document.createElement("option");
            option.value = time;
            option.textContent = current.entityType === "course"
                ? `${time} - ${ExamApi.addHours(time, current.entity.week_length)}`
                : time;
            elements.timeSelect.append(option);
        });

        if (selectedTime && !times.includes(selectedTime)) {
            const option = document.createElement("option");
            option.value = selectedTime;
            option.textContent = selectedTime;
            elements.timeSelect.append(option);
        }

        elements.timeSelect.value = selectedTime || "";
        elements.timeSelect.disabled = times.length === 0;
    }

    function populateCourseDates(selectedDate = "") {
        const dates = ExamApi.uniqueCourseDates(current.entity);
        elements.courseDateSelect.innerHTML = '<option value="">Выберите дату</option>';

        dates.forEach((date) => {
            const option = document.createElement("option");
            option.value = date;
            option.textContent = ExamApi.formatDate(date);
            elements.courseDateSelect.append(option);
        });

        if (selectedDate && !dates.includes(selectedDate)) {
            const option = document.createElement("option");
            option.value = selectedDate;
            option.textContent = ExamApi.formatDate(selectedDate);
            elements.courseDateSelect.append(option);
        }

        elements.courseDateSelect.value = selectedDate || "";
    }

    function updateCourseTimes(selectedTime = "") {
        const date = elements.courseDateSelect.value;
        const times = date ? ExamApi.courseTimesForDate(current.entity, date) : [];
        setTimeOptions(times, selectedTime);
    }

    function updateTutorTimes(selectedTime = "") {
        setTimeOptions(tutorTimes, selectedTime);
        elements.timeSelect.disabled = !elements.tutorDateInput.value;
    }

    function selectedDate() {
        return current.entityType === "course"
            ? elements.courseDateSelect.value
            : elements.tutorDateInput.value;
    }

    function selectedDuration() {
        if (current.entityType === "course") {
            return Number(current.entity.total_length || 0) * Number(current.entity.week_length || 0);
        }

        return Number(elements.durationInput.value || 1);
    }

    function updateDurationInfo() {
        if (current.entityType === "course") {
            const date = selectedDate();
            const lastLesson = date
                ? ExamApi.addWeeks(date, Math.max(0, Number(current.entity.total_length || 1) - 1))
                : "";
            elements.durationInfo.value = date
                ? `${current.entity.total_length} недель, ${current.entity.week_length} ч/нед., последнее занятие ${ExamApi.formatDate(lastLesson)}`
                : `${current.entity.total_length} недель, ${current.entity.week_length} ч/нед.`;
        }
    }

    function renderAutoOptions(options) {
        const badges = [];

        if (options.early_registration) {
            badges.push("Скидка за раннюю регистрацию 10%");
        }

        if (options.group_enrollment) {
            badges.push("Скидка за группу 15%");
        }

        if (options.intensive_course) {
            badges.push("Интенсивный курс +20%");
        }

        elements.autoOptions.innerHTML = badges.length
            ? badges.map((badge) => `<span class="badge text-bg-success">${badge}</span>`).join("")
            : '<span class="text-muted small">Автоматические скидки и надбавки пока не применяются.</span>';
    }

    function calculatePrice() {
        const date = selectedDate();
        const time = elements.timeSelect.value;
        const persons = Number(elements.personsInput.value || 1);
        const userOptions = getUserOptions();

        if (!date || !time) {
            const autoOptions = current.entityType === "course"
                ? ExamApi.getAutoOptions(current.entity, date || new Date().toISOString().slice(0, 10), persons)
                : { early_registration: false, group_enrollment: persons >= 5, intensive_course: false };
            renderAutoOptions(autoOptions);
            elements.totalPrice.textContent = "0 ₽";
            return null;
        }

        const result = current.entityType === "course"
            ? ExamApi.calculateCoursePrice(current.entity, date, time, persons, userOptions)
            : ExamApi.calculateTutorPrice(current.entity, selectedDuration(), persons);

        const options = {
            ...result.options,
            ...userOptions
        };

        renderAutoOptions(options);
        elements.totalPrice.textContent = ExamApi.formatMoney(result.price);
        return { ...result, options };
    }

    function buildPayload() {
        const date = selectedDate();
        const time = elements.timeSelect.value;
        const persons = Number(elements.personsInput.value || 1);
        const calculated = calculatePrice();

        if (!date || !time || !calculated) {
            throw new Error("Выберите дату и время занятия.");
        }

        const basePayload = {
            tutor_id: current.entityType === "tutor" ? Number(current.entity.id) : 0,
            course_id: current.entityType === "course" ? Number(current.entity.id) : 0,
            date_start: date,
            time_start: time,
            duration: selectedDuration(),
            persons,
            price: calculated.price,
            early_registration: Boolean(calculated.options.early_registration),
            group_enrollment: Boolean(calculated.options.group_enrollment),
            intensive_course: Boolean(calculated.options.intensive_course),
            supplementary: Boolean(calculated.options.supplementary),
            personalized: Boolean(calculated.options.personalized),
            excursions: Boolean(calculated.options.excursions),
            assessment: Boolean(calculated.options.assessment),
            interactive: Boolean(calculated.options.interactive)
        };

        return basePayload;
    }

    async function saveOrder() {
        let payload;

        try {
            payload = buildPayload();
        } catch (error) {
            ExamApi.showAlert(error.message, "warning");
            return;
        }

        elements.saveButton.disabled = true;
        elements.saveButton.textContent = current.mode === "edit" ? "Сохраняем..." : "Отправляем...";

        try {
            const result = current.mode === "edit"
                ? await ExamApi.updateOrder(current.order.id, payload)
                : await ExamApi.createOrder(payload);

            const type = result.is_local ? "warning" : "success";
            const message = result.is_local
                ? "API не ответил, заявка временно сохранена в локальном хранилище."
                : current.mode === "edit"
                    ? "Заявка успешно обновлена."
                    : "Заявка успешно отправлена.";

            ExamApi.showAlert(message, type);
            modal.hide();
            onSavedCallback(result);
        } catch (error) {
            ExamApi.showAlert(error.message, "danger");
        } finally {
            elements.saveButton.disabled = false;
            elements.saveButton.textContent = current.mode === "edit" ? "Сохранить" : "Отправить";
        }
    }

    function fillCourse(order = {}) {
        setVisible(elements.courseDateGroup, true);
        setVisible(elements.tutorDateGroup, false);
        setVisible(elements.courseDurationGroup, true);
        setVisible(elements.tutorDurationGroup, false);
        populateCourseDates(order.date_start || "");
        updateCourseTimes(order.time_start || "");
        updateDurationInfo();
    }

    function fillTutor(order = {}) {
        setVisible(elements.courseDateGroup, false);
        setVisible(elements.tutorDateGroup, true);
        setVisible(elements.courseDurationGroup, false);
        setVisible(elements.tutorDurationGroup, true);
        elements.tutorDateInput.value = order.date_start || new Date().toISOString().slice(0, 10);
        elements.durationInput.value = order.duration || 1;
        updateTutorTimes(order.time_start || "");
    }

    function openModal(entityType, entity, options = {}) {
        current = {
            mode: options.mode || "create",
            order: options.order || null,
            entityType,
            entity
        };

        resetForm();
        elements.modalTitle.textContent = current.mode === "edit"
            ? "Редактирование заявки"
            : "Оформление заявки";
        elements.saveButton.textContent = current.mode === "edit" ? "Сохранить" : "Отправить";
        elements.selectedTitle.value = entity.name;
        elements.selectedTeacher.value = entityType === "course"
            ? entity.teacher
            : `${entity.language_level || ""}, ${ExamApi.formatMoney(entity.price_per_hour)} в час`;
        elements.personsInput.value = options.order?.persons || 1;
        setUserOptions(options.order || {});

        if (entityType === "course") {
            fillCourse(options.order || {});
        } else {
            fillTutor(options.order || {});
        }

        calculatePrice();
        modal.show();
    }

    function openForCourse(course) {
        openModal("course", course);
    }

    function openForTutor(tutor) {
        openModal("tutor", tutor);
    }

    function openForOrder(order) {
        const isCourse = Number(order.course_id) > 0;
        const entity = isCourse
            ? ExamApi.findCourse(order.course_id)
            : ExamApi.findTutor(order.tutor_id);

        if (!entity) {
            ExamApi.showAlert("Не удалось найти курс или репетитора для этой заявки.", "danger");
            return;
        }

        openModal(isCourse ? "course" : "tutor", entity, {
            mode: "edit",
            order
        });
    }

    function init(options = {}) {
        elements = {
            modalTitle: byId("order-modal-title"),
            form: byId("order-form"),
            selectedTitle: byId("order-selected-title"),
            selectedTeacher: byId("order-selected-teacher"),
            courseDateGroup: byId("course-date-group"),
            tutorDateGroup: byId("tutor-date-group"),
            courseDateSelect: byId("order-course-date"),
            tutorDateInput: byId("order-tutor-date"),
            timeSelect: byId("order-time"),
            courseDurationGroup: byId("course-duration-group"),
            tutorDurationGroup: byId("tutor-duration-group"),
            durationInfo: byId("order-duration-info"),
            durationInput: byId("order-duration"),
            personsInput: byId("order-persons"),
            autoOptions: byId("auto-options"),
            totalPrice: byId("order-total-price"),
            saveButton: byId("order-save")
        };

        const modalElement = byId("order-modal");

        if (!modalElement || !elements.form) {
            return;
        }

        onSavedCallback = options.onSaved || (() => {});
        modal = new bootstrap.Modal(modalElement);
        elements.form.addEventListener("submit", (event) => {
            event.preventDefault();
            saveOrder();
        });
        elements.courseDateSelect.addEventListener("change", () => {
            updateCourseTimes();
            updateDurationInfo();
            calculatePrice();
        });
        elements.tutorDateInput.addEventListener("change", () => {
            updateTutorTimes();
            calculatePrice();
        });
        elements.timeSelect.addEventListener("change", calculatePrice);
        elements.personsInput.addEventListener("input", calculatePrice);
        elements.durationInput.addEventListener("input", calculatePrice);
        optionCheckboxes().forEach((checkbox) => {
            checkbox.addEventListener("change", calculatePrice);
        });
    }

    window.ExamOrderModal = {
        init,
        openForCourse,
        openForTutor,
        openForOrder
    };
})();
