# UV-VIS + Mid-IR 통합 스펙트럼 GUI

브라우저 기반 GUI 툴입니다.

## 기능
- UV-VIS Data Print Table 파일(nm)을 자동으로 μm로 변환
- Mid-IR CSV(2.5~20 μm)와 병합 플로팅
- 반사율(R), 투과율(T), 흡수율/복사율(A=1-R-T) 자동 계산
- 표시 항목 체크박스 (R/T/A)
- 0~1 Normalize 옵션
- Reference 시료 절대 반사율 배율 적용
  - `측정시료 절대 반사율 = reference 절대 반사율 × 측정 반사율`

## 실행
```bash
python3 -m http.server 8000
```
브라우저에서 `http://localhost:8000` 접속.

## 파일 포맷
숫자 3열 이상 데이터가 포함된 txt/csv/tsv 파일을 읽습니다.
- UV-VIS: `[wavelength_nm, reflectance, transmittance]`
- Mid-IR: `[wavelength_um, reflectance, transmittance]`

> 반사율/투과율이 0~100 범위(%)면 자동으로 0~1로 환산합니다.
