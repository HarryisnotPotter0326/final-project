package com.neo_morpheus.template_backend.app.StudentClassBalanceLedger;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.neo_morpheus.template_backend.app.Bill.Domain.Bill;
import com.neo_morpheus.template_backend.app.Student.Domain.Student;
import com.neo_morpheus.template_backend.app.Student.StudentRepository;
import com.neo_morpheus.template_backend.app.StudentClassBalanceLedger.Domain.StudentClassBalanceLedger;
import com.neo_morpheus.template_backend.app.StudentClassBalanceLedger.Domain.StudentClassBalanceLedger.SourceType;
import com.neo_morpheus.template_backend.app.MasterData.MasterDataRepository;
import com.neo_morpheus.template_backend.common.UuidRetryExecutor;
import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.MockitoAnnotations;

class StudentClassBalanceLedgerServiceTest {

    @Mock
    private StudentClassBalanceLedgerRepository ledgerRepository;

    @Mock
    private StudentRepository studentRepository;

    @Mock
    private MasterDataRepository masterDataRepository;

    private StudentClassBalanceLedgerService service;

    @BeforeEach
    void setUp() {
        MockitoAnnotations.openMocks(this);
        service = new StudentClassBalanceLedgerService(
            ledgerRepository,
            studentRepository,
            masterDataRepository,
            new UuidRetryExecutor()
        );
    }

    @Test
    void syncBillBalance_revertsAppliedHoursWhenBillBecomesUnpaid() {
        UUID billId = UUID.randomUUID();
        UUID studentId = UUID.randomUUID();

        Student student = new Student();
        student.setId(studentId);

        Bill bill = new Bill();
        bill.setId(billId);
        bill.setStudent(student);
        bill.setStatus(Bill.BillStatus.未繳費);

        StudentClassBalanceLedger existing = new StudentClassBalanceLedger();
        existing.setStudentId(studentId);
        existing.setSourceType(SourceType.BILL);
        existing.setSourceId(billId);
        existing.setSourceVersion(1);
        existing.setDeltaHours(new BigDecimal("10.00"));

        when(ledgerRepository.findBySourceTypeAndSourceId(SourceType.BILL, billId))
            .thenReturn(List.of(existing));
        when(ledgerRepository.save(any(StudentClassBalanceLedger.class)))
            .thenAnswer(invocation -> invocation.getArgument(0));
        when(studentRepository.findById(studentId)).thenReturn(Optional.of(student));
        when(ledgerRepository.sumDeltaHoursByStudentId(studentId)).thenReturn(BigDecimal.ZERO);

        service.syncBillBalance(bill, 2);

        ArgumentCaptor<StudentClassBalanceLedger> ledgerCaptor =
            ArgumentCaptor.forClass(StudentClassBalanceLedger.class);
        verify(ledgerRepository).save(ledgerCaptor.capture());
        StudentClassBalanceLedger savedLedger = ledgerCaptor.getValue();

        assertThat(savedLedger.getStudentId()).isEqualTo(studentId);
        assertThat(savedLedger.getSourceType()).isEqualTo(SourceType.BILL);
        assertThat(savedLedger.getSourceId()).isEqualTo(billId);
        assertThat(savedLedger.getSourceVersion()).isEqualTo(2);
        assertThat(savedLedger.getDeltaHours()).isEqualByComparingTo(new BigDecimal("-10.00"));
        assertThat(student.getRemainingClasses()).isEqualByComparingTo(new BigDecimal("0.00"));
    }
}
