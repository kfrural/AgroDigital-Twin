FROM python:3.12-slim

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    AIRFLOW_HOME=/opt/airflow \
    PYTHONPATH=/opt/airflow/pipelines

WORKDIR /opt/airflow

RUN apt-get update \
    && apt-get install -y --no-install-recommends build-essential gdal-bin libgdal-dev \
    && rm -rf /var/lib/apt/lists/*

COPY pipelines/requirements.txt /opt/airflow/requirements.txt

RUN pip install --no-cache-dir -r /opt/airflow/requirements.txt

COPY pipelines /opt/airflow/pipelines
COPY infra/airflow/create-admin-user.sh /usr/local/bin/create-airflow-admin

RUN chmod +x /usr/local/bin/create-airflow-admin

EXPOSE 8080

CMD ["sh", "-c", "airflow db migrate && exec airflow scheduler"]
