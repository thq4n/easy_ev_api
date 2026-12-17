# Easy EV Course API

REST API miễn phí để dạy Flutter gọi HTTP trong khóa Easy EV.

Schema khớp `EVStationEntity` trong app Flutter.

## Chạy local

```bash
npm install
npm start
```

Server: `http://localhost:3000`

Swagger UI (giống docs kiểu Swagger):

- Local: http://localhost:3000/docs
- Production: https://easy-ev-api.onrender.com/docs
- Spec: `/openapi.yaml` hoặc `/openapi.json`

Dev mode (auto reload):

```bash
npm run dev
```

## Endpoints

| Method | Path | Mô tả |
|--------|------|--------|
| `GET` | `/` | Danh sách endpoint |
| `GET` | `/stations` | Lấy tất cả trạm |
| `GET` | `/stations?latitude=10.77&longitude=106.70&distance=5` | Lọc theo bán kính (km) |
| `GET` | `/stations/:id` | Lấy 1 trạm |
| `POST` | `/stations` | Tạo trạm (201) |
| `PUT` | `/stations/:id` | Thay thế toàn bộ |
| `PATCH` | `/stations/:id` | Cập nhật một phần |
| `DELETE` | `/stations/:id` | Xóa trạm |

### Ví dụ body (POST / PUT)

```json
{
  "name": "Test Station",
  "address": "1 Nguyen Hue, District 1, HCMC",
  "latitude": 10.773,
  "longitude": 106.703,
  "pricePerKwh": 1.1,
  "chargerType": "CCS",
  "powerKw": 120,
  "available": true
}
```

### Status code dùng để dạy

- `200` — OK
- `201` — Created
- `400` — Body / query sai
- `404` — Không tìm thấy id / route

Thử nhanh bằng curl:

```bash
curl http://localhost:3000/stations
curl "http://localhost:3000/stations?latitude=10.77&longitude=106.70&distance=3"
curl http://localhost:3000/stations/0
curl -X POST http://localhost:3000/stations \
  -H "Content-Type: application/json" \
  -d '{"name":"Demo","address":"HCMC","latitude":10.77,"longitude":106.7,"pricePerKwh":1,"chargerType":"CCS"}'
```

## Deploy free trên Render

1. Push repo này lên GitHub.
2. Vào [render.com](https://render.com) → **New** → **Web Service**.
3. Connect repo, cấu hình:
   - **Root Directory:** để trống (repo root)
   - **Runtime:** Node
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Instance type:** Free
4. Deploy xong lấy URL dạng `https://easy-ev-api.onrender.com`.

Lưu ý free tier: service có thể **sleep** khi không ai gọi ~15 phút. Request đầu sau khi ngủ sẽ chậm 30–60s — bình thường khi dạy.

## Gọi từ Flutter

```dart
final uri = Uri.https('YOUR-APP.onrender.com', '/stations', {
  'latitude': '$latitude',
  'longitude': '$longitude',
  'distance': '$distance',
});

final response = await http.get(uri, headers: {
  'Accept': 'application/json',
});

if (response.statusCode != 200) return [];

final data = jsonDecode(response.body) as List<dynamic>;
return data
    .map((e) => EVStationEntity.fromJson(e as Map<String, dynamic>))
    .toList();
```

Local (Android emulator dùng `10.0.2.2`, iOS simulator / desktop dùng `localhost`):

```dart
final uri = Uri.http('localhost:3000', '/stations');
// Android emulator:
// final uri = Uri.http('10.0.2.2:3000', '/stations');
```

## Gợi ý lộ trình bài học

1. `GET /stations` + parse JSON → `EVStationEntity`
2. Query `latitude/longitude/distance`
3. `GET /stations/:id` + xử lý `404`
4. `POST` tạo trạm mới
5. `PATCH` / `PUT` / `DELETE`
6. (Nâng cao) So sánh với OpenChargeMap API thật
