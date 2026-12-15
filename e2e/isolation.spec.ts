import { expect, test, type APIRequestContext } from "@playwright/test";

async function guest(request: APIRequestContext) {
  const response = await request.post("/api/auth/guest/");
  expect(response.status()).toBe(200);
  const { access } = await response.json();
  return { Authorization: `Bearer ${access}` };
}

test("one guest cannot read, change or adjust another guest's workout", async ({ request }) => {
  const a = await guest(request);
  const b = await guest(request);

  const list = await request.get("/api/workouts/", { headers: a });
  const { id } = (await list.json())[0];
  const url = `/api/workouts/${id}/`;
  const before = await (await request.get(url, { headers: a })).json();

  expect((await request.get(url, { headers: b })).status()).toBe(404);
  expect((await request.patch(url, { headers: b, data: { rating: 1, comments: "mine now" } })).status()).toBe(404);
  const adjust = await request.post(`${url}adjust/`, { headers: b, data: { change_request: "no jumping" } });
  expect(adjust.status()).toBe(404);
  expect((await request.delete(url, { headers: b })).status()).toBe(404);

  const after = await (await request.get(url, { headers: a })).json();
  expect(after).toEqual(before);
});
