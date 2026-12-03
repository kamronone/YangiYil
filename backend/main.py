from fastapi import FastAPI

app = FastAPI(title="YangiYil API", version="0.2.0")

@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "yangi-yil", "version": "0.2.0"}
