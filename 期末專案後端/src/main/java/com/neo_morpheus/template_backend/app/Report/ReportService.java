package com.neo_morpheus.template_backend.app.Report;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.util.List;
import java.util.Map;

import org.apache.poi.ss.usermodel.*;
import org.apache.poi.ss.util.CellReference;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Service;


@Service
public class ReportService {
    public byte[] export(
        List<Map<String, String>> datas,
        List<Map<String, String>> mappings,
        int pageSize,
        String templatePath,
        String sheetName
    ) {
        if (datas == null || datas.size() == 0) {
            throw new IllegalArgumentException("報表/檔案資料不可為空");
        }

        if (mappings == null || mappings.size() == 0) {
            throw new IllegalArgumentException("報表/檔案欄位對應不可為空");
        }

        if (pageSize <= 0) {
            throw new IllegalArgumentException("報表/檔案分頁大小必須大於0");
        }

        try (
                InputStream inputStream = new ClassPathResource(templatePath).getInputStream();
                XSSFWorkbook workbook = new XSSFWorkbook(inputStream);
                ByteArrayOutputStream outputStream = new ByteArrayOutputStream()
        ) {
            Sheet templateSheet = workbook.getSheetAt(0);

            for (int i = 0; i < datas.size(); i++) {
                int pageIndex = i / pageSize;
                int slotIndex = i % pageSize;

                Sheet currentSheet = getOrCreateSheet(workbook, templateSheet, pageIndex, sheetName);
                Map<String, String> data = datas.get(i);
                Map<String, String> mapping = mappings.get(slotIndex);

                fillReceipt(currentSheet, mapping, data);
            }

            FormulaEvaluator evaluator = workbook.getCreationHelper().createFormulaEvaluator();
            evaluator.evaluateAll();

            workbook.write(outputStream);
            return outputStream.toByteArray();
            
        } catch (Exception e) {
            throw new RuntimeException("匯出報表/檔案失敗", e);
        }
    }

    private Sheet getOrCreateSheet(XSSFWorkbook workbook, Sheet templateSheet, int pageIndex, String sheetName) {
        if (pageIndex == 0) {
            workbook.setSheetName(0, String.format("%s-1", sheetName));
            return templateSheet;
        }

        String name = String.format("%s-%s", sheetName, pageIndex + 1);
        Sheet existedSheet = workbook.getSheet(name);
        if (existedSheet != null) {
            return existedSheet;
        }

        Sheet clonedSheet = workbook.cloneSheet(workbook.getSheetIndex(templateSheet));
        workbook.setSheetName(workbook.getSheetIndex(clonedSheet), sheetName);
        return clonedSheet;
    }

    private void fillReceipt(Sheet sheet, Map<String, String> mapping, Map<String, String> data) {
        for (String key : mapping.keySet()) {
            if (!data.containsKey(key)) {
                throw new IllegalArgumentException(String.format("報表/檔案資料缺少欄位: %s", key));
            }
            setCellValue(sheet, mapping.get(key), data.get(key));
        }
    }

    private void setCellValue(Sheet sheet, String cellAddress, String value) {
        Cell cell = getOrCreateCell(sheet, cellAddress);
        cell.setCellValue(value == null ? "" : value);
    }

    private Cell getOrCreateCell(Sheet sheet, String cellAddress) {
        CellReference ref = new CellReference(cellAddress);
        Row row = sheet.getRow(ref.getRow());
        if (row == null) {
            row = sheet.createRow(ref.getRow());
        }

        Cell cell = row.getCell(ref.getCol());
        if (cell == null) {
            cell = row.createCell(ref.getCol());
        }
        return cell;
    }
}
