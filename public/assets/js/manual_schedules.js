// Manual Schedule Management
let draggedElement = null;
let currentEditingId = null;
let debounceTimer;  // For throttle

function handleDragStart(e) {
    draggedElement = e.target;
    e.target.style.opacity = '0.5';
    e.dataTransfer.effectAllowed = 'move';
}

function handleDragEnd(e) {
    e.target.style.opacity = '1';
    draggedElement = null;
}

function handleDragOver(e) {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
}

function handleDragEnter(e) {
    if (e.target.classList.contains('drop-zone')) {
        e.target.classList.add('bg-yellow-100', 'border-2', 'border-dashed', 'border-yellow-400');
    }
}

function handleDragLeave(e) {
    if (e.target.classList.contains('drop-zone')) {
        e.target.classList.remove('bg-yellow-100', 'border-2', 'border-dashed', 'border-yellow-400');
    }
}

// Debounced sync + filter
function debouncedSyncAndFilter(input, type) {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
        const value = input.value;
        syncCourseFields(value, type);
        const listId = input.list.id;
        filterOptions(listId, value);
    }, 300);
}

// Debounced handler for course sync/filter
function debouncedCourseHandler(input, type) {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
        const value = input.value.trim();
        console.log(`Debounce fire: ${type}="${value}"`);  // Debug
        syncCourseFields(value, type);
        const listId = input.getAttribute('list');
        if (listId) filterOptions(listId, value);
    }, 250);  // 250ms throttle
}

// Bi-di sync: Exact/partial match, rebuilds lists
function syncCourseFields(value, type) {
    if (!value || !window.allCourses) return;
    console.log(`Sync ${type}: "${value}"`);  // Debug

    const codeInput = document.getElementById('course-code');
    const nameInput = document.getElementById('course-name');

    if (type === 'code') {
        // Exact code match → fill name
        const matching = window.allCourses.find(course => course && course.course_code === value);
        if (matching && matching.course_name) {
            nameInput.value = matching.course_name;
            console.log(`Code sync: "${value}" → "${matching.course_name}"`);
        }
    } else if (type === 'name') {
        // Partial name match (first hit) → fill code
        const matching = window.allCourses.find(course => course && course.course_name && course.course_name.toLowerCase().includes(value.toLowerCase()));
        if (matching && matching.course_code) {
            codeInput.value = matching.course_code;
            console.log(`Name sync: "${value}" → "${matching.course_code}"`);
        }
    }
}

// Enhanced filterOptions: Rebuild datalist with filtered options (fixes "no appear") + null guards
// Enhanced filterOptions - guarded, no dispatchEvent (loop fix)
// Filter/rebuild datalist - guarded, logs data
function filterOptions(datalistId, searchTerm = '') {
    const datalist = document.getElementById(datalistId);
    const input = document.querySelector(`input[list="${datalistId}"]`);
    if (!datalist || !input) return;

    searchTerm = searchTerm.toLowerCase();
    let options = [];
    let dataSource = null;

    if (datalistId === 'course-codes' && window.allCourses) {
        dataSource = 'allCourses';
        options = window.allCourses
            .filter(course => course && course.course_code && course.course_code.toLowerCase().includes(searchTerm))
            .map(course => ({ value: course.course_code, 'data-name': course.course_name || '' }));
    } else if (datalistId === 'course-names' && window.allCourses) {
        dataSource = 'allCourses';
        options = window.allCourses
            .filter(course => course && course.course_name && course.course_name.toLowerCase().includes(searchTerm))
            .map(course => ({ value: course.course_name, 'data-code': course.course_code || '' }));
    } else if (datalistId === 'faculty-names' && window.allFaculty) {
        dataSource = 'allFaculty';
        options = window.allFaculty
            .filter(fac => fac && fac.name && fac.name.toLowerCase().includes(searchTerm))
            .map(fac => ({ value: fac.name, 'data-id': fac.faculty_id || '' }));
    } else if (datalistId === 'section-names' && window.allSections) {
        dataSource = 'allSections';
        options = window.allSections
            .filter(sec => sec && sec.section_name && sec.section_name.toLowerCase().includes(searchTerm))
            .map(sec => ({ value: sec.section_name, 'data-year': sec.year_level || '' }));
    } else if (datalistId === 'room-names' && window.classrooms) {
        dataSource = 'classrooms';
        options = window.classrooms
            .filter(room => room && room.room_name && room.room_name.toLowerCase().includes(searchTerm))
            .map(room => ({ value: room.room_name, 'data-available': room.availability || 'available' }));
        if (!searchTerm || searchTerm === 'o') options.push({ value: 'Online' });  // Add Online on empty/O
    }

    console.log(`Filter ${datalistId}: "${searchTerm}" from ${dataSource || 'none'} → ${options.length} opts`);  // Debug

    if (options.length === 0) {
        console.warn(`No options for ${datalistId} - check data load`);
        return;
    }

    datalist.innerHTML = '';
    options.forEach(optData => {
        const option = document.createElement('option');
        option.value = optData.value;
        Object.keys(optData).forEach(key => {
            if (key !== 'value') option.setAttribute(key, optData[key]);
        });
        datalist.appendChild(option);
    });

    input.focus();  // Refresh native dropdown
}

// sortSections - guarded
function sortSections() {
    if (!window.allSections) {
        console.warn('sortSections: allSections null, skipping');
        return;
    }
    filterOptions('section-names', '');
    const datalist = document.getElementById('section-names');
    if (!datalist) return;
    const options = Array.from(datalist.options);
    options.sort((a, b) => {
        const getYear = (val, dataYear) => parseInt(dataYear || (val.match(/-[0-9]+/)?.[0]?.slice(1) || 0));
        const yearA = getYear(a.value, a.dataset.year);
        const yearB = getYear(b.value, b.dataset.year);
        if (yearA !== yearB) return yearA - yearB;
        const secA = a.value.match(/([A-D]|-?\d+)$/)?.[1] || '';
        const secB = b.value.match(/([A-D]|-?\d+)$/)?.[1] || '';
        if (/[A-D]/.test(secA) && !/[A-D]/.test(secB)) return -1;
        if (!/[A-D]/.test(secA) && /[A-D]/.test(secB)) return 1;
        return secA.localeCompare(secB);
    });
    datalist.innerHTML = '';
    options.forEach(opt => datalist.appendChild(opt));
}

// Emergency funcs
function openEmergencyFacultyModal() {
    const modal = document.getElementById('emergency-faculty-modal');
    if (modal) modal.classList.remove('hidden');
}
function closeEmergencyModal() {
    const modal = document.getElementById('emergency-faculty-modal');
    if (modal) modal.classList.add('hidden');
    const form = document.getElementById('emergency-form');
    if (form) form.reset();
}

function handleDrop(e) {
    e.preventDefault();
    const dropZone = e.target.closest('.drop-zone');
    if (dropZone && draggedElement && dropZone !== draggedElement.parentElement) {
        dropZone.classList.remove('bg-yellow-100', 'border-2', 'border-dashed', 'border-yellow-400');

        const scheduleId = draggedElement.dataset.scheduleId;
        const newDay = dropZone.dataset.day;
        const newStartTime = dropZone.dataset.startTime;
        const newEndTime = dropZone.dataset.endTime;

        const scheduleIndex = window.scheduleData.findIndex(s => s.schedule_id == scheduleId);
        if (scheduleIndex !== -1) {
            window.scheduleData[scheduleIndex].day_of_week = newDay;
            window.scheduleData[scheduleIndex].start_time = newStartTime + ':00';
            window.scheduleData[scheduleIndex].end_time = newEndTime + ':00';
        }

        const oldButton = draggedElement.parentElement.querySelector('button');
        if (oldButton) oldButton.style.display = 'block';

        const existingCard = dropZone.querySelector('.schedule-card');
        if (existingCard && existingCard !== draggedElement) {
            draggedElement.parentElement.appendChild(existingCard);
        }

        const newButton = dropZone.querySelector('button');
        if (newButton) newButton.style.display = 'none';

        dropZone.appendChild(draggedElement);
        showNotification('Schedule moved successfully! Don\'t forget to save changes.', 'success');
    }
}

function initializeDragAndDrop() {
    const dropZones = document.querySelectorAll('.drop-zone');
    dropZones.forEach(zone => {
        zone.addEventListener('dragover', handleDragOver);
        zone.addEventListener('dragenter', handleDragEnter);
        zone.addEventListener('dragleave', handleDragLeave);
        zone.addEventListener('drop', handleDrop);
    });
}

// Guarded openAddModal
function openAddModal() {
    // Guarded filters
    if (window.allCourses) filterOptions('course-codes', '');
    if (window.allCourses) filterOptions('course-names', '');
    if (window.allFaculty) filterOptions('faculty-names', '');
    if (window.allSections) {
        filterOptions('section-names', '');
        sortSections();
    }
    if (window.classrooms) filterOptions('room-names', '');

    document.getElementById('modal-title').textContent = 'Add Schedule';
    const form = document.getElementById('schedule-form');
    if (form) form.reset();
    const modal = document.getElementById('schedule-modal');
    if (modal) modal.classList.remove('hidden');
    document.getElementById('schedule-id').value = '';
    document.getElementById('modal-day').value = '';
    document.getElementById('modal-start-time').value = '';
    document.getElementById('modal-end-time').value = '';
    document.getElementById('course-code').value = '';
    document.getElementById('course-name').value = '';
    document.getElementById('faculty-name').value = '';
    document.getElementById('room-name').value = '';
    document.getElementById('section-name').value = '';
    document.getElementById('start-time').value = '07:30';
    document.getElementById('end-time').value = '08:30';
    document.getElementById('day-select').value = 'Monday';
    currentEditingId = null;
    showModal();
}

function openAddModalForSlot(day, startTime, endTime) {
    openAddModal();
    document.getElementById('modal-title').textContent = 'Add Schedule';
    document.getElementById('modal-day').value = day;
    document.getElementById('modal-start-time').value = startTime;
    document.getElementById('modal-end-time').value = endTime;
    document.getElementById('day-select').value = day;
    document.getElementById('start-time').value = startTime;
    document.getElementById('end-time').value = endTime;
}

// Guarded editSchedule
function editSchedule(scheduleId) {
    const schedule = window.scheduleData.find(s => s.schedule_id == scheduleId);
    if (schedule) {
        if (window.allCourses) filterOptions('course-codes', schedule.course_code || '');
        if (window.allCourses) filterOptions('course-names', schedule.course_name || '');
        if (window.allFaculty) filterOptions('faculty-names', schedule.faculty_name || '');
        if (window.allSections) {
            filterOptions('section-names', schedule.section_name || '');
            sortSections();
        }
        if (window.classrooms) filterOptions('room-names', schedule.room_name || '');

        document.getElementById('modal-title').textContent = 'Edit Schedule';
        document.getElementById('schedule-id').value = schedule.schedule_id;
        document.getElementById('course-code').value = schedule.course_code;
        document.getElementById('course-name').value = schedule.course_name;
        document.getElementById('faculty-name').value = schedule.faculty_name;
        document.getElementById('room-name').value = schedule.room_name || '';
        document.getElementById('section-name').value = schedule.section_name;
        document.getElementById('modal-day').value = schedule.day_of_week;
        document.getElementById('day-select').value = schedule.day_of_week;
        document.getElementById('modal-start-time').value = schedule.start_time.substring(0, 5);
        document.getElementById('start-time').value = schedule.start_time.substring(0, 5);
        document.getElementById('modal-end-time').value = schedule.end_time.substring(0, 5);
        document.getElementById('end-time').value = schedule.end_time.substring(0, 5);
        currentEditingId = scheduleId;
        showModal();
    } else {
        console.warn('Schedule not found for ID:', scheduleId);
    }
}

function showModal() {
    const modal = document.getElementById('schedule-modal');
    if (modal) modal.classList.remove('hidden');
}

function closeModal() {
    const modal = document.getElementById('schedule-modal');
    if (modal) modal.classList.add('hidden');
    const form = document.getElementById('schedule-form');
    if (form) form.reset();
    currentEditingId = null;
}

function handleScheduleSubmit(e) {
    e.preventDefault();
    const form = document.getElementById('schedule-form');
    if (!form) return;
    const formData = new FormData(form);
    const data = Object.fromEntries(formData);

    data.start_time = data.start_time + ':00';
    data.end_time = data.end_time + ':00';

    if (!data.course_code || !data.course_name || !data.faculty_name || !data.section_name || !data.day_of_week || !data.start_time || !data.end_time) {
        showNotification('Please fill out all required fields.', 'error');
        return;
    }

    const url = currentEditingId ? '/chair/updateSchedule' : '/chair/addSchedule';
    fetch(url, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/x-www-form-urlencoded'
        },
        body: new URLSearchParams(data)
    })
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                closeModal();
                showNotification(currentEditingId ? 'Schedule updated successfully!' : 'Schedule added successfully!', 'success');

                if (currentEditingId) {
                    const index = window.scheduleData.findIndex(s => s.schedule_id == currentEditingId);
                    if (index !== -1) {
                        window.scheduleData[index] = { ...window.scheduleData[index], ...data.schedule };
                    }
                } else {
                    window.scheduleData.push(data.schedule);
                }

                updateScheduleDisplay(window.scheduleData);
                initializeDragAndDrop();
            } else {
                showNotification(data.message || 'Failed to save schedule.', 'error');
            }
        })
        .catch(error => {
            console.error('Error:', error);
            showNotification('Error saving schedule: ' + error.message, 'error');
        });
}

function saveAllChanges() {
    const updatedSchedules = window.scheduleData.map(schedule => ({
        schedule_id: schedule.schedule_id,
        day_of_week: schedule.day_of_week,
        start_time: schedule.start_time,
        end_time: schedule.end_time,
        course_code: schedule.course_code,
        course_name: schedule.course_name,
        faculty_name: schedule.faculty_name,
        room_name: schedule.room_name || '',
        section_name: schedule.section_name
    }));

    fetch('/chair/schedule_management', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({ schedules: updatedSchedules })
    })
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                showNotification('All changes saved successfully!', 'success');
                window.scheduleData = data.schedules || [];
                updateScheduleDisplay(window.scheduleData);
                initializeDragAndDrop();
            } else {
                showNotification(data.message || 'Failed to save changes.', 'error');
            }
        })
        .catch(error => {
            console.error('Error:', error);
            showNotification('Error saving changes: ' + error.message, 'error');
        });
}

function openDeleteModal() {
    console.log('Opening delete modal...');
    const modal = document.getElementById('delete-confirmation-modal');

    if (!modal) {
        console.error('Delete confirmation modal element not found!');
        if (confirm('Are you sure you want to delete all schedules? This action cannot be undone.')) {
            confirmDeleteSchedules();
        }
        return;
    }

    modal.classList.remove('hidden');
    modal.style.display = 'flex';
    console.log('Modal should now be visible');
}

function closeDeleteModal() {
    console.log('Closing delete modal...');
    const modal = document.getElementById('delete-confirmation-modal');
    if (modal) {
        modal.classList.add('hidden');
        modal.style.display = 'none';
    }
}

function deleteAllSchedules() {
    console.log('Delete all schedules function called');
    openDeleteModal();
}

function confirmDeleteSchedules() {
    console.log('Confirming delete schedules...');

    const deleteButton = document.querySelector('#delete-confirmation-modal button[onclick="confirmDeleteSchedules()"]');
    let originalText = '';

    if (deleteButton) {
        originalText = deleteButton.innerHTML;
        deleteButton.innerHTML = '<i class="fas fa-spinner fa-spin mr-2"></i>Deleting...';
        deleteButton.disabled = true;
    }

    fetch('/chair/generate-schedules', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
            action: 'delete_schedules',
            confirm: 'true'
        }),
    })
        .then(response => {
            console.log('Delete response status:', response.status);
            return response.json();
        })
        .then(data => {
            console.log('Delete response data:', data);
            if (data.success) {
                showNotification('All schedules have been deleted successfully.', 'success');
                window.scheduleData = [];
                updateScheduleDisplay([]);

                const generationResults = document.getElementById('generation-results');
                if (generationResults) {
                    generationResults.classList.add('hidden');
                }
            } else {
                showNotification('Error deleting schedules: ' + (data.message || 'Unknown error'), 'error');
            }
        })
        .catch(error => {
            console.error('Delete error:', error);
            showNotification('Error deleting schedules: ' + error.message, 'error');
        })
        .finally(() => {
            if (deleteButton) {
                deleteButton.innerHTML = originalText;
                deleteButton.disabled = false;
            }
            closeDeleteModal();
        });
}

function deleteSchedule(scheduleId) {
    if (!confirm("Are you sure you want to delete this schedule?")) return;

    fetch("/chair/generate-schedules", {
        method: "POST",
        headers: {
            "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({
            action: "delete_schedule",
            schedule_id: scheduleId,
        }),
    })
        .then((response) => response.json())
        .then((data) => {
            if (data.success) {
                window.scheduleData = window.scheduleData.filter(
                    (s) => s.schedule_id != scheduleId
                );
                updateScheduleDisplay(window.scheduleData);
                showNotification("Schedule deleted successfully!", "success");
                initializeDragAndDrop();
            } else {
                showNotification(data.message || "Failed to delete schedule.", "error");
            }
        })
        .catch((error) => {
            console.error("Error:", error);
            showNotification("Error deleting schedule: " + error.message, "error");
        });
}

function filterSchedulesManual() {
    const yearLevel = document.getElementById('filter-year-manual').value;
    const section = document.getElementById('filter-section-manual').value;
    const room = document.getElementById('filter-room-manual').value;
    const scheduleCells = document.querySelectorAll('#schedule-grid .drop-zone');

    scheduleCells.forEach(cell => {
        const card = cell.querySelector('.schedule-card');
        if (card) {
            const itemYearLevel = card.dataset.yearLevel;
            const itemSectionName = card.dataset.sectionName;
            const itemRoomName = card.dataset.roomName;
            const matchesYear = !yearLevel || itemYearLevel === yearLevel;
            const matchesSection = !section || itemSectionName === section;
            const matchesRoom = !room || itemRoomName === room;

            card.style.display = matchesYear && matchesSection && matchesRoom ? 'block' : 'none';
        }

        const addButton = cell.querySelector('button');
        if (addButton) {
            addButton.style.display = !card || card.style.display === 'none' ? 'block' : 'none';
        }
    });
}

// Initialize event listeners
document.addEventListener('DOMContentLoaded', function () {
    // Emergency form listener
    const emergencyForm = document.getElementById('emergency-form');
    if (emergencyForm) {
        emergencyForm.addEventListener('submit', function (e) {
            e.preventDefault();
            const formData = new FormData(this);
            formData.append('action', 'add_temp_faculty');

            fetch('/chair/schedule-management', {
                method: 'POST',
                body: formData
            })
                .then(res => res.json())
                .then(data => {
                    if (data.success) {
                        window.allFaculty.push({ name: data.faculty_name, faculty_id: data.id });
                        filterOptions('faculty-names', document.getElementById('faculty-name').value);
                        document.getElementById('faculty-name').value = data.faculty_name;
                        showNotification('New faculty added temporarily!', 'success');
                        closeEmergencyModal();
                    } else {
                        showNotification('Error: ' + (data.message || 'Failed to add'), 'error');
                    }
                })
                .catch(err => {
                    console.error('Emergency add error:', err);
                    showNotification('Add failed: ' + err.message, 'error');
                });
        });
    }

    // Modal outside clicks
    const scheduleModal = document.getElementById('schedule-modal');
    if (scheduleModal) {
        scheduleModal.addEventListener('click', e => {
            if (e.target.id === 'schedule-modal') closeModal();
        });
    }

    const emergencyModal = document.getElementById('emergency-faculty-modal');
    if (emergencyModal) {
        emergencyModal.addEventListener('click', e => {
            if (e.target.id === 'emergency-faculty-modal') closeEmergencyModal();
        });
    }

    // Initialize drag-and-drop
    initializeDragAndDrop();

    // Add event listener for add schedule button
    const addScheduleBtn = document.getElementById('add-schedule-btn');
    if (addScheduleBtn) addScheduleBtn.addEventListener('click', openAddModal);

    // Add event listener for save changes button
    const saveChangesBtn = document.getElementById('save-changes-btn');
    if (saveChangesBtn) saveChangesBtn.addEventListener('click', saveAllChanges);

    // Add event listener for delete all button
    const deleteAllBtn = document.getElementById('delete-all-btn');
    if (deleteAllBtn) deleteAllBtn.addEventListener('click', deleteAllSchedules);

    // Add event listeners for filter dropdowns
    const filterYear = document.getElementById('filter-year-manual');
    if (filterYear) filterYear.addEventListener('change', filterSchedulesManual);

    const filterSection = document.getElementById('filter-section-manual');
    if (filterSection) filterSection.addEventListener('change', filterSchedulesManual);

    const filterRoom = document.getElementById('filter-room-manual');
    if (filterRoom) filterRoom.addEventListener('change', filterSchedulesManual);

    // NO old sync listeners - inline oninput handles with syncCourseFields
// Debounced input listeners for fields (overrides inline oninput for throttle)

const codeInput = document.getElementById('course-code');
    if (codeInput) codeInput.addEventListener('input', () => debouncedCourseHandler(codeInput, 'code'));

    const nameInput = document.getElementById('course-name');
    if (nameInput) nameInput.addEventListener('input', () => debouncedCourseHandler(nameInput, 'name'));
    ['course-code', 'course-name', 'faculty-name', 'section-name', 'room-name'].forEach(id => {
        const input = document.getElementById(id);
        if (input) {
            let type = id.includes('code') ? 'code' : id.includes('name') ? 'name' : null;
            input.addEventListener('input', () => debouncedSyncAndFilter(input, type));
        }
    });

    console.log('Page loaded - courses:', window.allCourses?.length || 0, 'faculty:', window.allFaculty?.length || 0);  // Debug globals
    console.log('Globals loaded:', { allCourses: window.allCourses?.length || 0, allFaculty: window.allFaculty?.length || 0, allSections: window.allSections?.length || 0 });  // Debug log
});
