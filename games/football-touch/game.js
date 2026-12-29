const canvas = document.getElementById('field');
const context = canvas.getContext('2d');
let ball = { x: 400, y: 300, dx: 3, dy: 2 };
let player = { x: 400, y: 520 };
let score = 0;
function resize() { canvas.width = innerWidth; canvas.height = innerHeight; }
addEventListener('resize', resize);
resize();
addEventListener('keydown', (event) => {
  if (event.key === 'ArrowLeft') player.x -= 25;
  if (event.key === 'ArrowRight') player.x += 25;
  if (event.key === 'ArrowUp') player.y -= 25;
  if (event.key === 'ArrowDown') player.y += 25;
  if (event.key === 'Enter') ball = { x: player.x, y: player.y - 30, dx: 5, dy: -8 };
});
function loop() {
  context.fillStyle = '#145a38';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.strokeStyle = '#ffffffaa';
  context.strokeRect(20, 20, canvas.width - 40, canvas.height - 40);
  context.beginPath(); context.moveTo(canvas.width / 2, 20); context.lineTo(canvas.width / 2, canvas.height - 20); context.stroke();
  ball.x += ball.dx; ball.y += ball.dy;
  if (ball.x < 20 || ball.x > canvas.width - 20) ball.dx *= -1;
  if (ball.y < 20) { score++; document.getElementById('score').textContent = `${score} - 0`; ball = { x: canvas.width / 2, y: canvas.height - 100, dx: 3, dy: -4 }; }
  if (ball.y > canvas.height - 20) ball.dy *= -1;
  context.fillStyle = '#b99cff';
  context.beginPath(); context.arc(player.x, player.y, 24, 0, Math.PI * 2); context.fill();
  context.fillStyle = '#fff';
  context.beginPath(); context.arc(ball.x, ball.y, 12, 0, Math.PI * 2); context.fill();
  requestAnimationFrame(loop);
}
loop();
