package com.neo_morpheus.template_backend.app.TutorDuty;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.lang.reflect.Proxy;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;

import com.neo_morpheus.template_backend.app.Teacher.TeacherRepository;
import com.neo_morpheus.template_backend.app.Template.Domain.Template;
import com.neo_morpheus.template_backend.app.Template.TemplateRepository;
import com.neo_morpheus.template_backend.app.TutorDuty.Domain.TutorDuty;
import com.neo_morpheus.template_backend.common.Annotation.Dept.DeptScopeContext;

class TutorDutyServiceScopeTest {

    private static final UUID DUTY_ID = UUID.fromString("11111111-1111-1111-1111-111111111111");
    private static final UUID TEMPLATE_ID = UUID.fromString("22222222-2222-2222-2222-222222222222");
    private static final UUID TEACHER_ID = UUID.fromString("33333333-3333-3333-3333-333333333333");
    private static final UUID DEPT_ID = UUID.fromString("44444444-4444-4444-4444-444444444444");

    @AfterEach
    void clearScope() {
        DeptScopeContext.clear();
    }

    @Test
    void getRejectsEmptyDepartmentScope() {
        TutorDutyService service = service(true);

        assertThrows(SecurityException.class, () -> service.get(DUTY_ID));
    }

    @Test
    void getRejectsDutyWhoseTemplateIsOutsideDepartmentScope() {
        DeptScopeContext.setDeptIds(Set.of(DEPT_ID));
        TutorDutyService service = service(false);

        assertThrows(SecurityException.class, () -> service.get(DUTY_ID));
    }

    @Test
    void getAllowsDutyWhoseTemplateIsInsideDepartmentScope() {
        DeptScopeContext.setDeptIds(Set.of(DEPT_ID));
        TutorDutyService service = service(true);

        assertDoesNotThrow(() -> service.get(DUTY_ID));
    }

    private TutorDutyService service(boolean templateInScope) {
        TutorDuty duty = new TutorDuty();
        duty.setId(DUTY_ID);
        duty.setTemplateId(TEMPLATE_ID);
        duty.setTeacherId(TEACHER_ID);
        duty.setDate(LocalDate.of(2026, 9, 23));
        duty.setStartTime(LocalTime.of(9, 0));
        duty.setEndTime(LocalTime.of(10, 0));

        TutorDutyRepository dutyRepository = proxy(TutorDutyRepository.class, (method, args) -> {
            if (method.getName().equals("findById")) return Optional.of(duty);
            throw new UnsupportedOperationException(method.getName());
        });
        TemplateRepository templateRepository = proxy(TemplateRepository.class, (method, args) -> {
            if (method.getName().equals("findByIdAndDeptIdIn")) {
                if (!templateInScope) return Optional.empty();
                Template template = new Template();
                template.setId(TEMPLATE_ID);
                template.setDeptId(DEPT_ID);
                return Optional.of(template);
            }
            throw new UnsupportedOperationException(method.getName());
        });
        TeacherRepository teacherRepository = proxy(TeacherRepository.class, (method, args) -> {
            if (method.getName().equals("findById")) return Optional.empty();
            throw new UnsupportedOperationException(method.getName());
        });

        return new TutorDutyService(
            dutyRepository,
            null,
            null,
            templateRepository,
            null,
            teacherRepository,
            null,
            null
        );
    }

    @SuppressWarnings("unchecked")
    private static <T> T proxy(Class<T> type, Invocation invocation) {
        return (T) Proxy.newProxyInstance(
            type.getClassLoader(),
            new Class<?>[] { type },
            (target, method, args) -> invocation.invoke(method, args)
        );
    }

    @FunctionalInterface
    private interface Invocation {
        Object invoke(java.lang.reflect.Method method, Object[] args);
    }
}
