(() => {
    "use strict";

    let orders = [];
    let currentPage = 1;
    let orderToDelete = null;
    let detailsModal;
    let deleteModal;

    const optionLabels = {
        early_registration: "Скидка за раннюю регистрацию",
        group_enrollment: "Скидка при групповой записи",
        intensive_course: "Интенсивный курс",
        supplementary: "Дополнительные учебные материалы",
        personalized: "Индивидуальные занятия",
        excursions: "Культурные экскурсии",
        assessment: "Оценка уровня владения языком",
        interactive: "Интерактивная онлайн-платформа"
    };

    function byId(id) {
        return document.getElementById(id);
    }

    function activeOptions(order) {
        return Object.entries(optionLabels)
            .filter(([key]) => Boolean(order[key]))
            .map(([, label]) => label);
    }

    function renderPagination(totalPages, page) {
        const container = byId("orders-pagination");
        container.innerHTML = "";

        if (totalPages <= 1) {
            return;
        }

        const list = document.createElement("ul");
        list.className = "pagination mb-0";

        for (let index = 1; index <= totalPages; index += 1) {
            const item = document.createElement("li");
            item.className = `page-item ${index === page ? "active" : ""}`;
            const button = document.createElement("button");
            button.className = "page-link";
            button.type = "button";
            button.textContent = index;
            button.addEventListener("click", () => {
                currentPage = index;
                renderOrders();
            });
            item.append(button);
            list.append(item);
        }

        container.append(list);
    }

    function orderDateText(order) {
        const date = ExamApi.formatDate(order.date_start);
        const time = order.time_start ? order.time_start.slice(0, 5) : "время не указано";
        return `${date}, ${time}`;
    }

    function renderOrders() {
        const body = byId("orders-body");
        const pageData = ExamApi.paginate(orders, currentPage);
        currentPage = pageData.page;
        body.innerHTML = "";

        if (!pageData.items.length) {
            body.innerHTML = `
                <tr>
                    <td colspan="5" class="text-center text-muted py-5">
                        Заявок пока нет. Вы можете оформить заявку на главной странице.
                    </td>
                </tr>
            `;
            byId("orders-pagination").innerHTML = "";
            return;
        }

        pageData.items.forEach((order, index) => {
            const entity = ExamApi.getOrderEntity(order);
            const row = document.createElement("tr");
            row.innerHTML = `
                <td>${(pageData.page - 1) * ExamApi.PAGE_SIZE + index + 1}</td>
                <td>
                    <strong>${entity.title}</strong>
                    <div class="small text-muted">${entity.subtitle}</div>
                </td>
                <td>${orderDateText(order)}</td>
                <td>${ExamApi.formatMoney(order.price)}</td>
                <td>
                    <div class="d-flex flex-wrap gap-2">
                        <button class="btn btn-outline-primary btn-sm" type="button" data-view-order="${order.id}">
                            Подробнее
                        </button>
                        <button class="btn btn-outline-success btn-sm" type="button" data-edit-order="${order.id}">
                            Изменить
                        </button>
                        <button class="btn btn-outline-danger btn-sm" type="button" data-delete-order="${order.id}">
                            Удалить
                        </button>
                    </div>
                </td>
            `;
            body.append(row);
        });

        renderPagination(pageData.totalPages, pageData.page);
    }

    function findOrder(id) {
        return orders.find((order) => Number(order.id) === Number(id));
    }

    function renderDetails(order) {
        const entity = ExamApi.getOrderEntity(order);
        const options = activeOptions(order);
        const type = entity.type === "course" ? "Курс" : "Репетитор";
        byId("details-body").innerHTML = `
            <dl class="row detail-list">
                <dt class="col-sm-4">Тип заявки</dt>
                <dd class="col-sm-8">${type}</dd>

                <dt class="col-sm-4">Название</dt>
                <dd class="col-sm-8">${entity.title}</dd>

                <dt class="col-sm-4">Описание</dt>
                <dd class="col-sm-8">${entity.description}</dd>

                <dt class="col-sm-4">Дата и время</dt>
                <dd class="col-sm-8">${orderDateText(order)}</dd>

                <dt class="col-sm-4">Продолжительность</dt>
                <dd class="col-sm-8">${order.duration} ч.</dd>

                <dt class="col-sm-4">Студентов</dt>
                <dd class="col-sm-8">${order.persons}</dd>

                <dt class="col-sm-4">Скидки и надбавки</dt>
                <dd class="col-sm-8">${options.length ? options.join(", ") : "Нет"}</dd>

                <dt class="col-sm-4">Стоимость</dt>
                <dd class="col-sm-8"><strong>${ExamApi.formatMoney(order.price)}</strong></dd>
            </dl>
        `;
        detailsModal.show();
    }

    function requestDelete(order) {
        orderToDelete = order;
        byId("delete-order-name").textContent = ExamApi.getOrderEntity(order).title;
        deleteModal.show();
    }

    async function confirmDelete() {
        if (!orderToDelete) {
            return;
        }

        const button = byId("confirm-delete");
        button.disabled = true;
        button.textContent = "Удаляем...";

        try {
            await ExamApi.deleteOrder(orderToDelete.id);
            orders = orders.filter((order) => Number(order.id) !== Number(orderToDelete.id));
            ExamApi.showAlert("Заявка удалена.", "success");
            deleteModal.hide();
            renderOrders();
        } catch (error) {
            ExamApi.showAlert(error.message, "danger");
        } finally {
            button.disabled = false;
            button.textContent = "Да";
            orderToDelete = null;
        }
    }

    function setupEvents() {
        byId("orders-body").addEventListener("click", (event) => {
            const viewButton = event.target.closest("[data-view-order]");
            const editButton = event.target.closest("[data-edit-order]");
            const deleteButton = event.target.closest("[data-delete-order]");

            if (viewButton) {
                renderDetails(findOrder(viewButton.dataset.viewOrder));
                return;
            }

            if (editButton) {
                ExamOrderModal.openForOrder(findOrder(editButton.dataset.editOrder));
                return;
            }

            if (deleteButton) {
                requestDelete(findOrder(deleteButton.dataset.deleteOrder));
            }
        });
        byId("confirm-delete").addEventListener("click", confirmDelete);
        byId("reload-orders").addEventListener("click", loadPageData);
    }

    async function loadPageData() {
        byId("orders-body").innerHTML = '<tr><td colspan="5" class="text-center py-5">Загружаем заявки...</td></tr>';

        const [courseResult, tutorResult] = await Promise.all([
            ExamApi.fetchCourses(),
            ExamApi.fetchTutors()
        ]);
        ExamApi.state.courses = courseResult.items;
        ExamApi.state.tutors = tutorResult.items;

        try {
            const orderResult = await ExamApi.fetchOrders();
            orders = orderResult.items;

            if (courseResult.fallback || tutorResult.fallback || orderResult.fallback) {
                ExamApi.showAlert("Часть данных показана из локального хранилища, потому что API не ответил вовремя.", "warning");
            }
        } catch (error) {
            orders = [];
            ExamApi.showAlert(error.message, "warning");
        }

        renderOrders();
    }

    document.addEventListener("DOMContentLoaded", () => {
        ExamApi.setupApiKeyForm();
        ExamOrderModal.init({
            onSaved: loadPageData
        });
        detailsModal = new bootstrap.Modal(byId("details-modal"));
        deleteModal = new bootstrap.Modal(byId("delete-modal"));
        setupEvents();
        loadPageData();
    });
})();
